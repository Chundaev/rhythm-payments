import { validate } from "./engine.js";

// Only this explicit list may leave the device, even after importing third-party JSON.
export function snapshot(items) {
  const fields = [
    "id",
    "name",
    "amount",
    "currency",
    "logo",
    "account",
    "cat",
    "start",
    "end",
    "unit",
    "step",
    "remind",
    "trial",
    "note",
  ];
  const data = {
    version: 1,
    list: items.map((item) => {
      const clean = Object.fromEntries(
        fields.filter((k) => Object.hasOwn(item, k)).map((k) => [k, item[k]]),
      );
      clean.log = Object.fromEntries(
        Object.entries(item.log).map(([date, { status, amount }]) => [
          date,
          { status, amount },
        ]),
      );
      return clean;
    }),
  };
  validate(data);
  return data;
}

const telegramOrigin = "https://oauth.telegram.org";

// Bind replies to the exact Telegram window. The server verifies the token,
// including its one-time nonce, before issuing a session cookie.
export async function telegramLogin(dialog) {
  const popup = window.open(
    "about:blank",
    "_blank",
    "popup,width=550,height=650",
  );
  if (!popup) throw "blocked";
  const controller = new AbortController();
  const cancel = () => controller.abort();
  dialog.addEventListener("close", cancel, { once: true });
  const timeout = setTimeout(cancel, 300000);
  async function post(action, body) {
    const res = await fetch("/auth/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    if (!res.ok) throw "login";
    return res.json();
  }
  try {
    const { url } = await post("start", {});
    const target = new URL(url);
    if (target.origin !== telegramOrigin || target.pathname !== "/auth")
      throw "login";
    const id_token = await new Promise((resolve, reject) => {
      function receive(event) {
        if (event.origin !== telegramOrigin || event.source !== popup) return;
        let msg = event.data;
        if (typeof msg === "string") {
          try {
            msg = JSON.parse(msg);
          } catch {
            return;
          }
        }
        if (msg?.event !== "auth_result") return;
        if (msg.error || typeof msg.result !== "string") finish(null);
        else finish(msg.result);
      }
      const stop = () => finish(null);
      function finish(token) {
        clearInterval(timer);
        window.removeEventListener("message", receive);
        controller.signal.removeEventListener("abort", stop);
        if (token) resolve(token);
        else reject("login");
      }
      const timer = setInterval(() => {
        if (popup.closed) stop();
      }, 500);
      window.addEventListener("message", receive);
      controller.signal.addEventListener("abort", stop, { once: true });
      if (controller.signal.aborted || popup.closed) return stop();
      popup.location.replace(target.href);
    });
    await post("callback", { id_token });
  } finally {
    clearTimeout(timeout);
    dialog.removeEventListener("close", cancel);
    if (!popup.closed) popup.close();
  }
}

export function accountPanel({
  modal,
  t,
  btn,
  local,
  replace,
  download,
  reflectAccount = () => {},
}) {
  let tab,
    generation = 0;
  const dialog = document.querySelector("dialog");
  const button = (action, ru, en, cls = "soft") =>
    btn("sync:" + action, t(ru, en), cls + " block");
  const p = (ru, en) => "<p>" + t(ru, en) + "</p>";
  function show(body) {
    modal(t("Синхронизация", "Sync devices"), body);
  }
  async function request(action, revision, data) {
    const headers = { "Content-Type": "application/json" };
    if (tab) headers["X-Rhythm-Session"] = tab;
    if (revision) headers["If-Match"] = revision;
    const response = await fetch("/api/" + action, {
      method: "POST",
      headers,
      body: data,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw response.status;
    return response.json();
  }
  let statusVersion = 0,
    expiry;
  function setSession(session) {
    clearTimeout(expiry);
    reflectAccount(session.signedIn);
    if (session.signedIn && session.remainingMs > 0) {
      expiry = setTimeout(() => {
        reflectAccount(false);
      }, session.remainingMs);
      expiry.unref?.();
    }
  }
  async function sessionStatus() {
    const seq = ++statusVersion;
    const session = await request("status");
    if (seq === statusVersion) setSession(session);
    return session;
  }
  let handlers = {};
  async function run(action) {
    const seq = ++generation;
    const current = () =>
      seq === generation &&
      dialog.open &&
      dialog.querySelector("[data-sync-pending]");
    const pending = () =>
      show(
        '<p data-sync-pending role="status">' +
          t("Проверяем…", "Checking…") +
          "</p>",
      );
    try {
      if (action === "signIn") {
        pending();
        await telegramLogin(dialog);
        if (current()) return run("open");
        return;
      }
      if (action === "open") {
        pending();
        const session = await sessionStatus();
        if (!current()) return;
        if (!session.signedIn) {
          show(
            p(
              "Гостевой режим. Платежи остаются в браузере. Вход через Telegram не включает синхронизацию.",
              "Guest mode. Payments stay in this browser. Signing in does not enable sync.",
            ) +
              p(
                "Telegram подтвердит идентификатор аккаунта. Телефон и доступ к переписке не нужны.",
                "Telegram confirms your account identifier. No phone number or access to chats is requested.",
              ) +
              button(
                "signIn",
                "Войти через Telegram",
                "Sign in with Telegram",
                "primary",
              ) +
              button("back", "Остаться гостем", "Continue as guest"),
          );
          return;
        }
        tab = session.tab;
        const label = p(
          "<strong>Вы вошли через Telegram</strong><br>Код аккаунта · ",
          "<strong>Signed in with Telegram</strong><br>Account code · ",
        ).replace("</p>", session.account + "</p>");
        const logout = button(
          "logout",
          "Выйти на этом устройстве",
          "Sign out on this device",
        );
        if (!session.enabled) {
          show(
            label +
              p(
                "Синхронизация выключена. Если разрешите её для этого сеанса, можно будет вручную отправить платежи, суммы, счета, заметки и историю на сервер «Ритма» или получить копию с него.",
                "Sync is off. If you allow it for this session, you can manually upload or download payments, amounts, account labels, notes and history on the Rhythm server.",
              ) +
              p(
                "Копия хранится до удаления. Сервер может её расшифровать. Telegram не получает платежи. Не указывайте полные данные карт.",
                "The server can decrypt the copy and keeps it until you delete it. Telegram does not receive payments. Never store full card details.",
              ) +
              button(
                "enable",
                "Разрешить синхронизацию",
                "Allow sync for this session",
                "primary",
              ) +
              logout,
          );
          return;
        }
        const { snapshot: remote } = await request("inspect");
        if (!current()) return;
        const initial = local();
        const when = remote
          ? new Date(remote.updated).toLocaleString(t("ru-RU", "en-US"))
          : "";
        const summary =
          p(
            "На устройстве · " + (initial?.length ?? 0),
            "On device · " + (initial?.length ?? 0),
          ) +
          (remote
            ? p(
                "На сервере · " + remote.entries + " · " + when,
                "On server · " + remote.entries + " · " + when,
              )
            : p("На сервере пока нет копии.", "No server copy yet."));
        const back = button("open", "Назад", "Back");
        const revision = remote?.revision || "new";
        function ensureLocal() {
          if (local() !== initial) throw 409;
        }
        const ask = (body, what, ru, en, danger = false) =>
          show(
            summary +
              body +
              button(what, ru, en, danger ? "danger" : "primary") +
              back,
          );
        handlers = {
          push: () =>
            ask(
              p(
                "Отправить все местные записи, включая заметки и историю? Существующая копия на сервере будет заменена целиком.",
                "Upload all local records, including notes and history? This replaces the entire server copy.",
              ),
              "confirmPush",
              "Отправить копию",
              "Upload copy",
              !!remote,
            ),
          confirmPush: async (current) => {
            ensureLocal();
            if (!initial?.length) throw 400;
            const data = JSON.stringify(snapshot(initial));
            if (new TextEncoder().encode(data).length > 1000000) throw 413;
            pending();
            await request("upload", revision, data);
            if (current())
              show(
                p(
                  "Копия отправлена. Чтобы увидеть её на другом устройстве, откройте там синхронизацию и получите копию.",
                  "Uploaded. Open sync on another device to download the copy.",
                ) + back,
              );
          },
          pull: () =>
            ask(
              p(
                "Копия заменит записи в этом браузере и останется здесь после выхода. На общем устройстве не загружайте личные данные.",
                "The copy replaces records in this browser and stays here after sign-out. Avoid downloading to shared devices.",
              ) +
                (initial?.length
                  ? button(
                      "backupLocal",
                      "Сначала скачать местную копию",
                      "Save local backup first",
                    )
                  : ""),
              "confirmPull",
              "Загрузить на устройство",
              "Download to this device",
              !!initial?.length,
            ),
          backupLocal: () => download(initial),
          confirmPull: async (current) => {
            pending();
            const data = await request("download", revision);
            if (!current()) return;
            ensureLocal();
            replace(validate(data));
          },
          erase: () =>
            ask(
              p(
                "Удалить серверную копию и отключить синхронизацию на всех устройствах? Местные записи сохранятся.",
                "Delete the server copy and disable sync on every device? Local records will remain.",
              ),
              "confirmErase",
              "Удалить с сервера",
              "Delete from server",
              true,
            ),
          confirmErase: async (current) => {
            pending();
            await request("erase", revision);
            if (current())
              show(
                p(
                  "Серверная копия удалена. Записи в браузерах сохранились.",
                  "Server copy deleted. Browser records were kept.",
                ) + back,
              );
          },
        };
        show(
          label +
            summary +
            p(
              "Синхронизация вручную. Выберите, какую копию сохранить. Данные не объединяются.",
              "Manual sync. Choose the copy to keep. Records are not merged.",
            ) +
            (initial?.length
              ? button(
                  "push",
                  "Отправить на сервер",
                  "Upload from this device",
                  "primary",
                )
              : p(
                  "Демо и пустые списки не отправляются.",
                  "Sample data and empty lists cannot be uploaded.",
                )) +
            (remote
              ? button("pull", "Получить с сервера", "Download server copy") +
                button("erase", "Удалить серверную копию", "Delete server copy")
              : "") +
            button("disable", "Отключить синхронизацию", "Turn off sync") +
            logout,
        );
        return;
      }
      if (action === "back") {
        dialog.close();
        return;
      }
      if (["enable", "disable", "logout"].includes(action)) {
        pending();
        await request(action);
        if (action === "logout") {
          ++statusVersion;
          tab = undefined;
          setSession({ signedIn: false });
        }
        if (!current()) return;
        if (action === "enable") return run("open");
        show(
          p(
            action === "logout" ? "Вы вышли." : "Синхронизация отключена.",
            action === "logout" ? "Signed out." : "Sync turned off.",
          ) +
            p(
              "Местные записи и ранее отправленная копия сохранены.",
              "Local records and any existing server copy are kept.",
            ) +
            button("back", "Готово", "Done"),
        );
        return;
      }
      await handlers[action]?.(current);
    } catch (code) {
      if (code === 401) setSession({ signedIn: false });
      if (seq !== generation || !dialog.open) return;
      if (action === "signIn") {
        show(
          (code === "blocked"
            ? p(
                "Разрешите всплывающие окна для «Ритма» и повторите вход.",
                "Allow pop-ups for Rhythm and try again.",
              )
            : p(
                "Вход не завершён. Откройте «Ритм» в браузере и повторите попытку. Местные записи сохранены.",
                "Sign-in did not finish. Open Rhythm in your browser and retry. Local records are safe.",
              )) + button("open", "Вернуться", "Back"),
        );
        return;
      }
      const msg =
        code === 409
          ? p(
              "Записи или аккаунт изменились. Проверьте копии заново.",
              "Records or account changed. Review copies again.",
            )
          : code === 413
            ? p(
                "Копия больше 1 МБ. Используйте экспорт JSON.",
                "Copy exceeds 1 MB. Use JSON export.",
              )
            : code === 401 || code === 403
              ? p(
                  "Сеанс завершён или синхронизация отключена.",
                  "Session expired or sync disabled.",
                )
              : p(
                  "Не удалось подтвердить результат. Проверьте соединение и состояние копии.",
                  "Could not confirm the result. Check the connection and the server copy.",
                );
      show(msg + button("open", "Проверить снова", "Check again"));
    }
  }
  dialog.addEventListener("close", () => {
    generation++;
    handlers = {};
  });
  // Reading the session never retrieves a snapshot or enables sync.
  run.refresh = () => sessionStatus().catch(() => {});
  return run;
}
