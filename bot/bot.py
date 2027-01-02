import asyncio
import json
import logging
import os
import re
import time
from pathlib import Path

from aiogram import Bot, Dispatcher, F
from aiogram.enums import ContentType
from aiogram.filters import CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (
    CallbackQuery,
    ChatJoinRequest,
    ChatMemberUpdated,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    Message,
    ReplyKeyboardMarkup,
    Update,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")

BOT_TOKEN = os.getenv("BOT_TOKEN", "9083869368:AAGBpwE7WvHXdYKQq9dZkakb6qoqowqlSQc")
ADMIN_CHAT_ID = -5326612355  # WBM HELP (автообновляется при первом сообщении/апдейте из группы)
OWNER_ID = 5915368479
DB_PATH = Path(__file__).with_name("bot_data.json")


def load_db() -> dict:
    default = {
        "users": {},
        "approved_members": [OWNER_ID],
        "pending_joins": [],
        "admin_chat_id": ADMIN_CHAT_ID,
        "senior_admins": [OWNER_ID],
        "tickets": {},
        "next_ticket_id": 1,
        "settings": {
            "remind_interval_sec": 10800,   # Повтор обычных неотвеченных тикетов (0 = выкл)
            "autoclose_sec": 86400,         # Автозакрытие через 1 минуту после ответа (0 = выкл)
        },
    }
    if not DB_PATH.exists():
        return default
    try:
        data = json.loads(DB_PATH.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise ValueError("Invalid DB")
        for k, v in default.items():
            data.setdefault(k, v)
        if OWNER_ID not in data["approved_members"]:
            data["approved_members"].append(OWNER_ID)
        if OWNER_ID not in data["senior_admins"]:
            data["senior_admins"].append(OWNER_ID)
        data["settings"].setdefault("remind_interval_sec", 60)
        data["settings"].setdefault("autoclose_sec", 60)
        return data
    except Exception:
        return default


def save_db(data: dict) -> None:
    tmp_path = DB_PATH.with_suffix(".tmp")
    tmp_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_path.replace(DB_PATH)


db = load_db()


def get_admin_chat_id() -> int:
    val = db.get("admin_chat_id")
    return int(val) if val else ADMIN_CHAT_ID


def is_group_chat(chat_id: int) -> bool:
    return chat_id in {ADMIN_CHAT_ID, get_admin_chat_id()}


def ensure_user(user_id: int, username: str | None = None, full_name: str | None = None) -> dict:
    key = str(user_id)
    entry = db["users"].get(key)
    clean_username = (username or "").lstrip("@").lower()

    if not entry:
        entry = {
            "id": user_id,
            "username": clean_username,
            "full_name": full_name or f"id{user_id}",
            "admin_lvl": 3 if user_id == OWNER_ID else 0,
            "support_num": None,
        }
        db["users"][key] = entry
    else:
        if clean_username:
            entry["username"] = clean_username
        if full_name:
            entry["full_name"] = full_name
        if user_id == OWNER_ID:
            entry["admin_lvl"] = 3

    save_db(db)
    return entry


def find_user_by_ref(ref: str) -> dict | None:
    ref = ref.strip()
    if ref.isdigit():
        return db["users"].get(ref)
    clean = ref.lstrip("@").lower()
    for u in db["users"].values():
        if (u.get("username") or "").lower() == clean:
            return u
    return None


def get_admin_lvl(user_id: int) -> int:
    if int(user_id) == OWNER_ID:
        return 3
    entry = db["users"].get(str(user_id))
    return int(entry.get("admin_lvl", 0)) if entry else 0


def is_senior(user_id: int) -> bool:
    return int(user_id) == OWNER_ID or (
        int(user_id) in db.get("senior_admins", []) and get_admin_lvl(user_id) >= 3
    )


def get_senior_mentions() -> str:
    ids = [OWNER_ID]
    for sid in db.get("senior_admins", []):
        sid_int = int(sid)
        if sid_int not in ids and is_senior(sid_int):
            ids.append(sid_int)

    tags = []
    for sid in ids:
        u = db.get("users", {}).get(str(sid))
        uname = (u or {}).get("username")
        if uname:
            tags.append(f"@{uname}")
        else:
            tags.append(f'<a href="tg://user?id={sid}">старший адм</a>')
    return " ".join(tags)


def is_approved(user_id: int) -> bool:
    return int(user_id) == OWNER_ID or int(user_id) in db["approved_members"] or get_admin_lvl(user_id) >= 1


def find_open_ticket_by_user(user_id: int) -> dict | None:
    for t in db["tickets"].values():
        if t.get("user_id") == user_id and t.get("status") in ("open", "escalated", "answered"):
            return t
    return None


class SupportStates(StatesGroup):
    waiting_for_problem = State()


def main_menu_kb() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="Тех поддержка")],
            [KeyboardButton(text="Купить сборку"), KeyboardButton(text="Мои сборки")],
        ],
        resize_keyboard=True,
    )


def cancel_kb() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(keyboard=[[KeyboardButton(text="Отмена")]], resize_keyboard=True)


def group_admin_kb(lvl: int) -> InlineKeyboardMarkup:
    rows = [
        [
            InlineKeyboardButton(text="Заявки", callback_data="gadm:joins"),
            InlineKeyboardButton(text="Список всех", callback_data="gadm:list"),
        ]
    ]
    if lvl >= 3:
        rows.append(
            [
                InlineKeyboardButton(text="Номер саппорта", callback_data="gadm:num"),
                InlineKeyboardButton(text="Лвл адм", callback_data="gadm:lvl"),
            ]
        )
        rows.append(
            [
                InlineKeyboardButton(text="Старшая админка", callback_data="gadm:senior"),
                InlineKeyboardButton(text="Таймеры", callback_data="gadm:timers"),
            ]
        )
    return InlineKeyboardMarkup(inline_keyboard=rows)


def ticket_actions_kb(ticket_id: int, escalated: bool = False) -> InlineKeyboardMarkup:
    rows = []
    if not escalated:
        rows.append([InlineKeyboardButton(text="Передать старшей администрации", callback_data=f"tkt:esc:{ticket_id}")])
    rows.append([InlineKeyboardButton(text="Закрыть тикет", callback_data=f"tkt:close:{ticket_id}")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def extract_user_id(msg: Message | None) -> int | None:
    if not msg:
        return None
    text = msg.text or msg.caption or ""
    m = re.search(r"User ID:\s*(\d+)", text)
    return int(m.group(1)) if m else None


def extract_ticket_id(msg: Message | None) -> int | None:
    if not msg:
        return None
    text = msg.text or msg.caption or ""
    m = re.search(r"Тикет\s*#(\d+)", text)
    return int(m.group(1)) if m else None


async def bot_reply_private(message: Message, text: str, reply_markup=None) -> None:
    """Отправляет результат админ-команды в ЛС вызывающему; если ЛС закрыто — отвечает в чате."""
    if message.chat.type == "private":
        await message.answer(text, reply_markup=reply_markup)
        return

    if message.from_user:
        try:
            await message.bot.send_message(message.from_user.id, text, reply_markup=reply_markup)
            try:
                await message.delete()
            except Exception:
                pass
            return
        except Exception:
            pass

    await message.reply(text, reply_markup=reply_markup)


dp = Dispatcher()
ensure_user(OWNER_ID, username="hokageow", full_name="Owner WBM")


@dp.update.outer_middleware()
async def log_and_sync_chat(handler, event: Update, data: dict):
    msg = event.message
    if msg and msg.chat.type in ("group", "supergroup"):
        if msg.text and re.match(
            r"^/(admin|list|num|lvl|senior|remind|autoclose|unlock|allow|invite|revoke_links|chatid)(?:@\w+)?(?:\s|$)",
            msg.text.strip(),
            re.I,
        ):
            if db.get("admin_chat_id") != msg.chat.id:
                db["admin_chat_id"] = msg.chat.id
                save_db(db)
        logging.info(
            "GRP chat_id=%s type=%s from=%s text=%r",
            msg.chat.id,
            msg.chat.type,
            msg.from_user.id if msg.from_user else None,
            msg.text,
        )
    return await handler(event, data)


@dp.error()
async def on_error(event):
    logging.exception("Unhandled error: %s", getattr(event, "exception", event))
    return True


# --- Фоновый цикл: повтор обычных неотвеченных тикетов (только в группу) + автозакрытие ---
async def ticket_watcher(bot: Bot):
    while True:
        await asyncio.sleep(15)
        now = time.time()
        remind_sec = int(db.get("settings", {}).get("remind_interval_sec", 60))
        autoclose_sec = int(db.get("settings", {}).get("autoclose_sec", 60))
        chat_id = get_admin_chat_id()
        changed = False

        for tid_str, t in list(db.get("tickets", {}).items()):
            status = t.get("status")
            tid = int(tid_str)
            uid = t.get("user_id")

            # Повтор только обычных неотвеченных (переданные старшим висят в закрепе без повторов)
            if status == "open" and not t.get("escalated") and remind_sec > 0:
                last_remind = float(t.get("last_remind_at", t.get("created_at", now)))
                if now - last_remind >= remind_sec:
                    t["last_remind_at"] = now
                    changed = True
                    lock_tag = f"\nВ работе у: {t.get('locked_by_name')}" if t.get("locked_by") else ""
                    text = (
                        f"⏰ Напоминание! Неотвеченный тикет #{tid}\n"
                        f"От: {t.get('full_name')} ({t.get('uname')})\n"
                        f"User ID: {uid}{lock_tag}\n"
                        f"Текст: {t.get('preview', '(медиа)')}\n"
                        f"Reply на это сообщение для ответа."
                    )
                    try:
                        await bot.send_message(
                            chat_id,
                            text,
                            reply_markup=ticket_actions_kb(tid, False),
                        )
                    except Exception as e:
                        logging.warning("Remind failed for ticket #%s: %s", tid, e)

            # Автозакрытие после ответа админа (уведомление только в группу)
            elif status == "answered" and autoclose_sec > 0:
                answered_at = float(t.get("last_admin_reply_at", 0))
                if answered_at > 0 and now - answered_at >= autoclose_sec:
                    t["status"] = "closed"
                    t["closed_at"] = now
                    t["locked_by"] = None
                    t["locked_by_name"] = None
                    t["escalated"] = False
                    changed = True
                    try:
                        await bot.send_message(
                            chat_id,
                            f"✅ Тикет #{tid} (User ID: {uid}) закрыт автоматически "
                            f"(нет новых сообщений от пользователя после ответа).",
                        )
                    except Exception:
                        pass

        if changed:
            save_db(db)


# --- Сервис ---
@dp.message(F.text.regexp(r"^/chatid(?:@\w+)?$"))
async def cmd_chatid(message: Message):
    await bot_reply_private(message, f"Chat ID: {message.chat.id} | Type: {message.chat.type}")


# --- Личка: меню и тикеты ---
@dp.message(CommandStart(), F.chat.type == "private")
async def cmd_start(message: Message, state: FSMContext):
    await state.clear()
    u = message.from_user
    ensure_user(u.id, u.username, u.full_name)
    await message.answer(
        "Привет, это техподдержка Work By Mansory (WBM).",
        reply_markup=main_menu_kb(),
    )


@dp.message(F.chat.type == "private", F.text == "Тех поддержка")
async def support_start(message: Message, state: FSMContext):
    await state.set_state(SupportStates.waiting_for_problem)
    await message.answer(
        "Опишите свою проблему.\n"
        "Если вы нашли баг в сборке/плагинах сборки - опишите баг, время бага "
        "и прикрепите фото/видео.",
        reply_markup=cancel_kb(),
    )


@dp.message(SupportStates.waiting_for_problem, F.text == "Отмена")
async def support_cancel(message: Message, state: FSMContext):
    await state.clear()
    await message.answer("Обращение отменено.", reply_markup=main_menu_kb())


@dp.message(F.chat.type == "private", SupportStates.waiting_for_problem)
async def support_receive(message: Message, state: FSMContext):
    user = message.from_user
    ensure_user(user.id, user.username, user.full_name)
    uname = f"@{user.username}" if user.username else f"id{user.id}"
    target_chat = get_admin_chat_id()
    now = time.time()

    ticket_id = int(db.get("next_ticket_id", 1))
    db["next_ticket_id"] = ticket_id + 1
    preview = (message.text or message.caption or "(медиафайл)")[:200]

    db["tickets"][str(ticket_id)] = {
        "id": ticket_id,
        "user_id": user.id,
        "username": user.username or "",
        "uname": uname,
        "full_name": user.full_name,
        "preview": preview,
        "status": "open",          # open -> escalated -> answered -> closed
        "escalated": False,
        "locked_by": None,
        "locked_by_name": None,
        "created_at": now,
        "last_remind_at": now,
        "last_admin_reply_at": 0,
    }
    save_db(db)

    header = (
        f"Тикет #{ticket_id} | Новое обращение в ТП Work By Mansory\n"
        f"От: {user.full_name} ({uname})\n"
        f"User ID: {user.id}\n"
        f"Reply на это сообщение для ответа."
    )

    try:
        if message.text:
            await message.bot.send_message(
                target_chat,
                f"{header}\n\nТекст:\n{message.text}",
                reply_markup=ticket_actions_kb(ticket_id),
            )
        else:
            await message.bot.send_message(
                target_chat,
                header,
                reply_markup=ticket_actions_kb(ticket_id),
            )
            await message.copy_to(target_chat)
    except Exception as e:
        logging.exception("Failed to send ticket: %s", e)
        await message.answer("Не удалось передать обращение в группу, попробуйте позже.")
        return

    await state.clear()
    await message.answer(
        f"Ваше обращение (тикет #{ticket_id}) в работе. "
        f"На ответ обычно уходит до 24 часов, иногда до 3 дней.",
        reply_markup=main_menu_kb(),
    )


@dp.message(F.chat.type == "private", F.text == "Купить сборку")
async def buy_pack(message: Message):
    await message.answer("Каталог сборок: https://wbm-work.gamer.gd/?i=1")


@dp.message(F.chat.type == "private", F.text == "Мои сборки")
async def my_packs(message: Message):
    await message.answer("Ваши покупки и выдача: проверьте доступ в портале WBM.")


@dp.message(F.chat.type == "private", ~F.text.startswith("/"))
async def user_followup_in_ticket(message: Message):
    t = find_open_ticket_by_user(message.from_user.id)
    if not t:
        return
    now = time.time()
    is_esc = bool(t.get("escalated"))
    t["status"] = "escalated" if is_esc else "open"
    t["last_remind_at"] = now
    t["last_admin_reply_at"] = 0
    if message.text or message.caption:
        t["preview"] = (message.text or message.caption)[:200]
    save_db(db)

    tid = t["id"]
    target_chat = get_admin_chat_id()
    lock_tag = f"\nВ работе у: {t.get('locked_by_name')}" if t.get("locked_by") else ""
    esc_tag = f"\nСтаршая адм: {get_senior_mentions()}" if is_esc else ""
    header = (
        f"Тикет #{tid} | Дополнение от пользователя\n"
        f"От: {t['full_name']} ({t['uname']})\n"
        f"User ID: {t['user_id']}{lock_tag}{esc_tag}\n"
        f"Reply на это сообщение для ответа."
    )
    try:
        if message.text:
            await message.bot.send_message(
                target_chat,
                f"{header}\n\nТекст:\n{message.text}",
                parse_mode="HTML",
                reply_markup=ticket_actions_kb(tid, is_esc),
            )
        else:
            await message.bot.send_message(
                target_chat,
                header,
                parse_mode="HTML",
                reply_markup=ticket_actions_kb(tid, is_esc),
            )
            await message.copy_to(target_chat)
    except Exception:
        pass


# --- Действия по тикету (только для админов в группе) ---
@dp.callback_query(F.data.startswith("tkt:"))
async def cb_ticket_action(call: CallbackQuery):
    lvl = get_admin_lvl(call.from_user.id)
    if lvl < 1:
        await call.answer("Нет доступа.", show_alert=True)
        return

    _, action, tid_str = call.data.split(":")
    t = db.get("tickets", {}).get(tid_str)
    if not t:
        await call.answer("Тикет не найден.", show_alert=True)
        return

    tid = int(tid_str)
    uid = t["user_id"]
    chat_id = get_admin_chat_id()

    if action == "esc":
        if t.get("escalated"):
            await call.answer("Уже передан старшей администрации.", show_alert=True)
            return
        t["escalated"] = True
        t["status"] = "escalated"
        t["locked_by"] = None
        t["locked_by_name"] = None
        save_db(db)

        try:
            await call.bot.send_message(
                uid,
                f"Передал ваше обращение (тикет #{tid}) старшей администрации. "
                f"Ожидание ответа составляет от 12 до 72 часов, в некоторых случаях требуется больше времени.",
            )
        except Exception:
            pass

        senior_tags = get_senior_mentions()
        pin_msg = await call.bot.send_message(
            chat_id,
            f"📌 Тикет #{tid} (User ID: {uid}) передан старшей администрации: {senior_tags}\n"
            f"В закрепе без напоминаний до ответа старшего админа. Обычные админы ответить не могут.",
            parse_mode="HTML",
            reply_markup=ticket_actions_kb(tid, True),
        )
        try:
            await call.bot.pin_chat_message(chat_id, pin_msg.message_id, disable_notification=True)
        except Exception:
            pass

        if call.message:
            try:
                await call.message.edit_reply_markup(reply_markup=ticket_actions_kb(tid, True))
            except Exception:
                pass
        await call.answer("Передано старшей администрации.", show_alert=True)

    elif action == "close":
        t["status"] = "closed"
        t["closed_at"] = time.time()
        t["locked_by"] = None
        t["locked_by_name"] = None
        t["escalated"] = False
        save_db(db)

        await call.bot.send_message(
            chat_id,
            f"🔒 Тикет #{tid} (User ID: {uid}) закрыт администратором.",
        )
        if call.message:
            try:
                await call.message.edit_reply_markup(reply_markup=None)
            except Exception:
                pass
        await call.answer(f"Тикет #{tid} закрыт.", show_alert=True)


# --- Заявки и защита входа в группу ---
@dp.chat_join_request()
async def on_join_request(event: ChatJoinRequest):
    if not is_group_chat(event.chat.id):
        return
    u = event.from_user
    ensure_user(u.id, u.username, u.full_name)
    if u.id not in db["pending_joins"]:
        db["pending_joins"].append(u.id)
        save_db(db)

    uname = f"@{u.username}" if u.username else f"id{u.id}"
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="Одобрить", callback_data=f"grp:ok:{u.id}"),
                InlineKeyboardButton(text="Отклонить", callback_data=f"grp:no:{u.id}"),
            ]
        ]
    )
    await event.bot.send_message(
        event.chat.id,
        f"Заявка в группу: {u.full_name} ({uname}) | ID {u.id}",
        reply_markup=kb,
    )


@dp.chat_member()
async def on_member_update(event: ChatMemberUpdated):
    if not is_group_chat(event.chat.id):
        return
    new_status = event.new_chat_member.status
    user = event.new_chat_member.user
    uid = user.id

    if new_status in ("member", "administrator", "creator"):
        if is_approved(uid):
            if uid not in db["approved_members"]:
                db["approved_members"].append(uid)
                save_db(db)
            return

        try:
            await event.bot.ban_chat_member(event.chat.id, uid)
            await event.bot.unban_chat_member(event.chat.id, uid)
        except Exception as e:
            logging.warning("Kick failed for %s: %s", uid, e)

        ensure_user(uid, user.username, user.full_name)
        if uid not in db["pending_joins"]:
            db["pending_joins"].append(uid)
            save_db(db)

        uname = f"@{user.username}" if user.username else f"id{uid}"
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="Одобрить", callback_data=f"grp:ok:{uid}"),
                    InlineKeyboardButton(text="Забанить", callback_data=f"grp:ban:{uid}"),
                ]
            ]
        )
        await event.bot.send_message(
            event.chat.id,
            f"Неодобренный вход заблокирован: {user.full_name} ({uname}) | ID {uid}",
            reply_markup=kb,
        )


@dp.message(
    F.chat.type.in_({"group", "supergroup"}),
    F.content_type.in_({ContentType.NEW_CHAT_MEMBERS, ContentType.LEFT_CHAT_MEMBER}),
)
async def hide_join_service_msg(message: Message):
    if not is_group_chat(message.chat.id):
        return
    try:
        await message.delete()
    except Exception:
        pass


# --- Команды админки (всё через бот в ЛС вызывающему) ---
@dp.message(F.text.regexp(r"^/admin(?:@\w+)?$"))
async def grp_admin(message: Message, state: FSMContext):
    await state.clear()
    u = message.from_user
    if not u:
        return
    ensure_user(u.id, u.username, u.full_name)
    lvl = get_admin_lvl(u.id)
    if lvl < 1:
        return
    sen = " (Старший адм)" if is_senior(u.id) else ""
    await bot_reply_private(
        message,
        f"Панель админки WBM (ваш lvl: {lvl}{sen})",
        reply_markup=group_admin_kb(lvl),
    )


@dp.message(F.text.regexp(r"^/list(?:@\w+)?$"))
async def grp_list(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 1:
        return
    lines = []
    for u in db["users"].values():
        sen = " | СТАРШИЙ" if is_senior(u["id"]) else ""
        lines.append(
            f"@{u['username'] if u.get('username') else 'no_user'} | {u['id']} | "
            f"lvl {u.get('admin_lvl', 0)} | #{u.get('support_num') or '-'}{sen}"
        )
    await bot_reply_private(message, "\n".join(lines)[:4000] or "Список пуст.")


@dp.message(F.text.regexp(r"^/num(?:@\w+)?(?:\s+.+)?$"))
async def grp_num(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 3:
        await bot_reply_private(message, "Формат: /num @username 07")
        return
    target = find_user_by_ref(parts[1])
    if not target:
        await bot_reply_private(message, "Пользователь не найден (нужен /start боту или ID).")
        return
    target["support_num"] = parts[2]
    save_db(db)
    await bot_reply_private(message, f"Саппорт #{parts[2]} выдан для ID {target['id']}.")


@dp.message(F.text.regexp(r"^/lvl(?:@\w+)?(?:\s+.+)?$"))
async def grp_lvl(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 3 or not parts[2].isdigit():
        await bot_reply_private(message, "Формат: /lvl @username 2")
        return
    lvl = int(parts[2])
    if lvl not in (0, 1, 2, 3):
        await bot_reply_private(message, "Уровень должен быть от 0 до 3.")
        return
    target = find_user_by_ref(parts[1])
    if not target:
        await bot_reply_private(message, "Пользователь не найден (нужен /start боту или ID).")
        return
    target["admin_lvl"] = lvl
    save_db(db)
    await bot_reply_private(message, f"Выдан {lvl} lvl для ID {target['id']}.")


@dp.message(F.text.regexp(r"^/senior(?:@\w+)?(?:\s+.+)?$"))
async def grp_senior(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 3 or parts[2] not in ("0", "1"):
        await bot_reply_private(message, "Формат: /senior @username 1 (выдать) или /senior @username 0 (снять)")
        return
    target = find_user_by_ref(parts[1])
    uid = int(target["id"]) if target else (int(parts[1]) if parts[1].isdigit() else None)
    if not uid:
        await bot_reply_private(message, "Пользователь не найден.")
        return
    if parts[2] == "1":
        if uid not in db["senior_admins"]:
            db["senior_admins"].append(uid)
        if target and int(target.get("admin_lvl", 0)) < 3:
            target["admin_lvl"] = 3
        save_db(db)
        await bot_reply_private(message, f"ID {uid} назначен старшей администрацией (3 lvl).")
    else:
        if uid == OWNER_ID:
            await bot_reply_private(message, "Владельца нельзя снять со старшей администрации.")
            return
        if uid in db["senior_admins"]:
            db["senior_admins"].remove(uid)
        save_db(db)
        await bot_reply_private(message, f"ID {uid} снят со старшей администрации.")


@dp.message(F.text.regexp(r"^/remind(?:@\w+)?(?:\s+.+)?$"))
async def grp_remind(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 2 or not parts[1].isdigit():
        cur = db["settings"].get("remind_interval_sec", 60)
        await bot_reply_private(message, f"Текущий интервал повтора: {cur} сек.\nФормат: /remind 60 (0 = выкл)")
        return
    sec = int(parts[1])
    db["settings"]["remind_interval_sec"] = sec
    save_db(db)
    await bot_reply_private(message, f"Интервал повтора неотвеченных тикетов: {sec} сек.")


@dp.message(F.text.regexp(r"^/autoclose(?:@\w+)?(?:\s+.+)?$"))
async def grp_autoclose(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 2 or not parts[1].isdigit():
        cur = db["settings"].get("autoclose_sec", 60)
        await bot_reply_private(message, f"Текущее автозакрытие: {cur} сек.\nФормат: /autoclose 60 (0 = выкл)")
        return
    sec = int(parts[1])
    db["settings"]["autoclose_sec"] = sec
    save_db(db)
    await bot_reply_private(message, f"Автозакрытие тикетов после ответа: {sec} сек.")


@dp.message(F.text.regexp(r"^/unlock(?:@\w+)?(?:\s+.+)?$"))
async def grp_unlock_ticket(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 2 or not parts[1].isdigit():
        await bot_reply_private(message, "Формат: /unlock 12")
        return
    t = db.get("tickets", {}).get(parts[1])
    if not t:
        await bot_reply_private(message, "Тикет не найден.")
        return
    t["locked_by"] = None
    t["locked_by_name"] = None
    if t.get("status") == "answered":
        t["status"] = "escalated" if t.get("escalated") else "open"
    save_db(db)
    await bot_reply_private(message, f"Блокировка с тикета #{parts[1]} снята.")


@dp.message(F.text.regexp(r"^/allow(?:@\w+)?(?:\s+.+)?$"))
async def grp_allow(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 2:
        await bot_reply_private(message, "Формат: /allow @username или /allow ID")
        return
    target = find_user_by_ref(parts[1])
    uid = int(target["id"]) if target else (int(parts[1]) if parts[1].isdigit() else None)
    if not uid:
        await bot_reply_private(message, "Не найден.")
        return
    if uid not in db["approved_members"]:
        db["approved_members"].append(uid)
        save_db(db)
    try:
        await message.bot.unban_chat_member(get_admin_chat_id(), uid, only_if_banned=True)
    except Exception:
        pass
    await bot_reply_private(message, f"ID {uid} добавлен в одобренные.")


@dp.message(F.text.regexp(r"^/invite(?:@\w+)?(?:\s+.+)?$"))
async def grp_invite(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    parts = (message.text or "").split()
    if len(parts) != 2:
        await bot_reply_private(message, "Формат: /invite @username или /invite ID")
        return

    target = find_user_by_ref(parts[1])
    uid = int(target["id"]) if target else (int(parts[1]) if parts[1].isdigit() else None)
    if not uid:
        await bot_reply_private(message, "Пользователь не найден.")
        return

    if uid not in db["approved_members"]:
        db["approved_members"].append(uid)
        save_db(db)

    chat_id = get_admin_chat_id()
    try:
        await message.bot.unban_chat_member(chat_id, uid, only_if_banned=True)
    except Exception:
        pass

    try:
        link = await message.bot.create_chat_invite_link(
            chat_id,
            member_limit=1,
            creates_join_request=False,
        )
        try:
            await message.bot.send_message(uid, f"Доступ в WBM HELP открыт: {link.invite_link}")
            await bot_reply_private(message, f"Ссылка отправлена в ЛС для ID {uid}.")
        except Exception:
            await bot_reply_private(message, f"Ссылка для ID {uid}: {link.invite_link}")
    except Exception as e:
        await bot_reply_private(message, f"Не удалось создать ссылку: {e}")


@dp.message(F.text.regexp(r"^/revoke_links(?:@\w+)?$"))
async def grp_revoke_links(message: Message, state: FSMContext):
    await state.clear()
    if not message.from_user or get_admin_lvl(message.from_user.id) < 3:
        return
    chat_id = get_admin_chat_id()
    try:
        link = await message.bot.create_chat_invite_link(
            chat_id,
            creates_join_request=True,
        )
        await bot_reply_private(message, f"Новая ссылка с заявками: {link.invite_link}")
    except Exception as e:
        await bot_reply_private(message, f"Ошибка создания ссылки: {e}")


@dp.callback_query(F.data.startswith("grp:"))
async def cb_grp_join(call: CallbackQuery):
    if get_admin_lvl(call.from_user.id) < 3:
        await call.answer("Нужен 3 lvl.", show_alert=True)
        return

    _, action, uid_str = call.data.split(":")
    uid = int(uid_str)
    chat_id = get_admin_chat_id()

    if uid in db["pending_joins"]:
        db["pending_joins"].remove(uid)

    if action == "ok":
        if uid not in db["approved_members"]:
            db["approved_members"].append(uid)
        save_db(db)

        approved = False
        try:
            await call.bot.approve_chat_join_request(chat_id, uid)
            approved = True
        except Exception as e:
            logging.warning("approve_chat_join_request failed for %s: %s", uid, e)

        try:
            await call.bot.unban_chat_member(chat_id, uid, only_if_banned=True)
        except Exception:
            pass

        if not approved:
            try:
                invite = await call.bot.create_chat_invite_link(
                    chat_id,
                    member_limit=1,
                    creates_join_request=False,
                )
                await call.bot.send_message(
                    uid,
                    f"Заявка в WBM HELP одобрена. Зайди по ссылке: {invite.invite_link}",
                )
                if call.message:
                    await call.message.edit_text(f"Одобрено + выдана ссылка (ID {uid})")
            except Exception as e:
                if call.message:
                    await call.message.edit_text(f"В белый список добавлен, но впустить не удалось: {e}")
        else:
            if call.message:
                await call.message.edit_text(f"Принят в группу: ID {uid}")

    elif action == "ban":
        if uid in db["approved_members"]:
            db["approved_members"].remove(uid)
        save_db(db)
        try:
            await call.bot.ban_chat_member(chat_id, uid)
            if call.message:
                await call.message.edit_text(f"Забанен: ID {uid}")
        except Exception as e:
            if call.message:
                await call.message.edit_text(f"Ошибка бана: {e}")

    else:
        try:
            await call.bot.decline_chat_join_request(chat_id, uid)
        except Exception:
            pass
        save_db(db)
        if call.message:
            await call.message.edit_text(f"Отклонён: ID {uid}")

    await call.answer()


@dp.callback_query(F.data.startswith("gadm:"))
async def cb_grp_admin(call: CallbackQuery, state: FSMContext):
    await state.clear()
    u = call.from_user
    ensure_user(u.id, u.username, u.full_name)
    lvl = get_admin_lvl(u.id)
    action = call.data.split(":")[1]

    if action == "list":
        if lvl < 1:
            await call.answer("Нет доступа.", show_alert=True)
            return
        lines = [
            f"@{item['username'] if item.get('username') else 'no_user'} | {item['id']} | "
            f"lvl {item.get('admin_lvl', 0)} | #{item.get('support_num') or '-'}"
            f"{' | СТАРШИЙ' if is_senior(item['id']) else ''}"
            for item in db["users"].values()
        ]
        try:
            await call.bot.send_message(u.id, "\n".join(lines)[:4000] or "Пусто.")
            await call.answer("Отправлено в ЛС.", show_alert=False)
        except Exception:
            await call.answer("Сначала напиши боту /start в ЛС.", show_alert=True)
        return

    if lvl < 3:
        await call.answer("Нужен 3 lvl.", show_alert=True)
        return

    try:
        if action == "joins":
            if not db["pending_joins"]:
                await call.bot.send_message(u.id, "Заявок нет.")
            for uid in list(db["pending_joins"]):
                kb = InlineKeyboardMarkup(
                    inline_keyboard=[
                        [
                            InlineKeyboardButton(text="Одобрить", callback_data=f"grp:ok:{uid}"),
                            InlineKeyboardButton(text="Отклонить", callback_data=f"grp:no:{uid}"),
                        ]
                    ]
                )
                await call.bot.send_message(u.id, f"Заявка ID {uid}", reply_markup=kb)
        elif action == "num":
            await call.bot.send_message(u.id, "Выдача номера: /num @username 07")
        elif action == "lvl":
            await call.bot.send_message(u.id, "Выдача уровня: /lvl @username 2 (0-3)")
        elif action == "senior":
            await call.bot.send_message(u.id, "Старшая админка:\n/senior @username 1 — выдать\n/senior @username 0 — снять")
        elif action == "timers":
            r = db["settings"].get("remind_interval_sec", 60)
            a = db["settings"].get("autoclose_sec", 60)
            await call.bot.send_message(
                u.id,
                f"Текущие таймеры:\n"
                f"• Повтор неотвеченных: {r} сек (/remind 60)\n"
                f"• Автозакрытие: {a} сек (/autoclose 60)",
            )
        await call.answer("Отправлено в ЛС.", show_alert=False)
    except Exception:
        await call.answer("Сначала напиши боту /start в ЛС.", show_alert=True)


# --- Reply-ответ из группы (одним сообщением + защита старших тикетов + закреп за ответившим) ---
@dp.message(F.chat.type.in_({"group", "supergroup"}), F.reply_to_message.is_not(None), ~F.from_user.is_bot)
async def grp_reply_user(message: Message):
    if not is_group_chat(message.chat.id):
        return
    if message.text and message.text.startswith("/"):
        return
    responder_id = message.from_user.id
    lvl = get_admin_lvl(responder_id)
    if lvl < 1:
        return
    target_id = extract_user_id(message.reply_to_message)
    if not target_id:
        return

    tid = extract_ticket_id(message.reply_to_message)
    t = db.get("tickets", {}).get(str(tid)) if tid else find_open_ticket_by_user(target_id)

    u = ensure_user(responder_id, message.from_user.username, message.from_user.full_name)
    responder_label = (
        "Владелец WBM"
        if responder_id == OWNER_ID
        else (
            f"Саппорт №{u.get('support_num')}"
            if u.get("support_num")
            else (f"@{u['username']}" if u.get("username") else f"ID {responder_id}")
        )
    )

    if t:
        if t.get("status") == "closed":
            try:
                await message.bot.send_message(responder_id, f"Тикет #{t['id']} уже закрыт.")
            except Exception:
                await message.reply("Тикет уже закрыт.")
            return

        # Переданные старшей администрации тикеты нельзя отвечать обычным админам (до ответа старшего)
        if t.get("escalated") and not is_senior(responder_id):
            try:
                await message.bot.send_message(
                    responder_id,
                    f"Тикет #{t['id']} передан старшей администрации. Обычные админы ответить не могут.",
                )
            except Exception:
                await message.reply("Тикет передан старшей администрации.")
            return

        locked_by = t.get("locked_by")
        if locked_by is not None and int(locked_by) != int(responder_id) and int(responder_id) != OWNER_ID:
            locker_name = t.get("locked_by_name") or f"ID {locked_by}"
            try:
                await message.bot.send_message(
                    responder_id,
                    f"Тикет #{t['id']} уже закреплён за {locker_name}. Ответить может только он.",
                )
            except Exception:
                await message.reply(f"Тикет #{t['id']} уже закреплён за {locker_name}.")
            return

        if t.get("locked_by") is None:
            t["locked_by"] = responder_id
            t["locked_by_name"] = responder_label
            save_db(db)

    header = (
        "Ответ от владельца Work By Mansory (WBM):"
        if lvl >= 3
        else f"Ответ от саппорта №{u.get('support_num') or 'без номера'}:"
    )

    try:
        if message.text:
            await message.bot.send_message(target_id, f"{header}\n\n{message.text}")
        elif (
            message.caption is not None
            or message.photo
            or message.video
            or message.document
            or message.audio
            or message.voice
        ):
            caption = f"{header}\n\n{message.caption}" if message.caption else header
            await message.copy_to(target_id, caption=caption)
        else:
            await message.bot.send_message(target_id, header)
            await message.copy_to(target_id)

        if t:
            t["status"] = "answered"
            t["locked_by"] = responder_id
            t["locked_by_name"] = responder_label
            t["last_admin_reply_at"] = time.time()
            save_db(db)

        try:
            await message.bot.send_message(
                responder_id,
                f"Ответ отправлен пользователю ID {target_id}. Тикет закреплён за вами.",
            )
        except Exception:
            await message.reply("Отправлено.")
    except Exception as e:
        await message.reply(f"Ошибка отправки: {e}")


async def main():
    bot = Bot(token=BOT_TOKEN)
    watcher_task = asyncio.create_task(ticket_watcher(bot))
    try:
        while True:
            try:
                logging.info("Starting polling...")
                await dp.start_polling(
                    bot,
                    allowed_updates=dp.resolve_used_update_types(),
                )
            except asyncio.CancelledError:
                break
            except Exception as e:
                logging.exception("Polling crashed: %s. Restarting in 5s...", e)
                await asyncio.sleep(5)
    finally:
        watcher_task.cancel()


if __name__ == "__main__":
    asyncio.run(main())