const state = {
  screen: "home",
  themeChoice: localStorage.getItem("housemate-theme") || "system",
  expenses: [
    { name: "Internet", amount: "$45.00", meta: "Paid by Alex" },
    { name: "Groceries", amount: "$86.42", meta: "Paid by You" },
  ],
  chores: [
    { id: 1, name: "Recycling", assignee: "You", due: "Today", done: false },
    { id: 2, name: "Kitchen", assignee: "Alex", due: "Tomorrow", done: true },
    { id: 3, name: "Walkway", assignee: "Priya", due: "Friday", done: false },
  ],
  shopping: [
    { id: 1, name: "Milk", bought: false, low: false },
    { id: 2, name: "Dish soap", bought: false, low: true },
    { id: 3, name: "Toilet paper", bought: true, low: false },
  ],
};

const screen = document.querySelector("#screen");
const title = document.querySelector("#screen-title");
const dialog = document.querySelector("#flow-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogContent = document.querySelector("#dialog-content");
const toast = document.querySelector("#toast");

function applyTheme() {
  let choice = state.themeChoice;
  if (choice === "system") {
    choice = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = choice;
  document.querySelector('meta[name="theme-color"]').content = choice === "dark" ? "#111315" : "#ffffff";
  document.querySelector("#theme-icon").textContent = choice === "dark" ? "☾" : "☀";
}

function setTheme(choice) {
  state.themeChoice = choice;
  localStorage.setItem("housemate-theme", choice);
  applyTheme();
  if (state.screen === "house") render();
  showToast(`${choice === "system" ? "System" : choice[0].toUpperCase() + choice.slice(1)} theme selected`);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function escapeHtml(value) {
  const node = document.createElement("span");
  node.textContent = value;
  return node.innerHTML;
}

function openDialog(kind) {
  if (kind === "expense") {
    dialogTitle.textContent = "Add expense";
    dialogContent.innerHTML = `
      <div class="field"><label for="amount">Amount</label><input id="amount" inputmode="decimal" value="60.00" /></div>
      <div class="field"><label for="description">For</label><input id="description" value="Supplies" /></div>
      <div class="field"><label for="paid-by">Paid by</label><select id="paid-by"><option>You</option><option>Alex</option><option>Priya</option></select></div>
      <div class="field"><label>Split</label><div class="segmented" data-segmented>
        <button class="segment active" type="button">Equal</button><button class="segment" type="button">Exact</button><button class="segment" type="button">Percent</button>
      </div></div>
      <button class="primary full" type="submit" value="save-expense">Save</button>`;
  } else if (kind === "settle") {
    dialogTitle.textContent = "Settle up";
    dialogContent.innerHTML = `
      <p>You → Alex</p>
      <div class="field"><label for="settle-amount">Amount</label><input id="settle-amount" inputmode="decimal" value="24.50" /></div>
      <p>Paid outside app</p>
      <button class="primary full" type="submit" value="save-settlement">Record payment</button>`;
  } else if (kind === "chore") {
    dialogTitle.textContent = "Add chore";
    dialogContent.innerHTML = `
      <div class="field"><label for="chore-name">Chore</label><input id="chore-name" value="Vacuum" /></div>
      <div class="field"><label for="chore-frequency">Rotation</label><select id="chore-frequency"><option>Every 7 days</option><option>Every 14 days</option><option>One-time</option></select></div>
      <button class="primary full" type="submit" value="save-chore">Create rotation</button>`;
  } else if (kind === "item") {
    dialogTitle.textContent = "Add shopping item";
    dialogContent.innerHTML = `
      <div class="field"><label for="item-name">Item</label><input id="item-name" value="" placeholder="Coffee" /></div>
      <button class="primary full" type="submit" value="save-item">Add item</button>`;
  } else if (kind === "invite") {
    dialogTitle.textContent = "Invite someone";
    dialogContent.innerHTML = `
      <p>Anyone with this code can join Maple House for 7 days.</p>
      <div class="card"><strong>MAPLE-7K3P</strong></div>
      <button class="secondary full" type="submit" value="copy-code">Copy code</button>`;
  }
  dialog.showModal();
}

function render() {
  document.querySelectorAll(".tab").forEach(tab => {
    const active = tab.dataset.screen === state.screen;
    tab.classList.toggle("active", active);
    tab.toggleAttribute("aria-current", active);
  });

  if (state.screen === "home") {
    title.textContent = "Home";
    screen.innerHTML = `
      <h2 class="section-title">Needs you today</h2>
      <button class="card full secondary" type="button" data-action="open-chore"><div class="card-row"><strong>Recycling</strong><span class="pill">Today</span></div><p>Assigned to You</p></button>
      <button class="card full secondary" type="button" data-action="open-money"><div class="card-row"><strong>You owe Alex</strong><span class="amount">$24.50</span></div></button>
      <button class="card full secondary" type="button" data-action="open-shopping"><div class="card-row"><strong>Dish soap is low</strong><span class="pill">Supply</span></div></button>
      <h2 class="section-title">Quick add</h2>
      <div class="actions two">
        <button class="primary" type="button" data-dialog="expense">Expense</button>
        <button class="secondary" type="button" data-dialog="item">Shopping item</button>
      </div>`;
  } else if (state.screen === "money") {
    title.textContent = "Money";
    screen.innerHTML = `
      <h2 class="section-title">Balances</h2>
      <button class="card full secondary" type="button" data-dialog="settle"><div class="card-row"><strong>You owe Alex</strong><span class="amount">$24.50</span></div></button>
      <div class="card"><div class="card-row"><strong>Priya owes Alex</strong><span class="amount positive">$30.00</span></div></div>
      <h2 class="section-title">Recent</h2>
      ${state.expenses.map(expense => `<div class="card"><div class="card-row"><strong>${escapeHtml(expense.name)}</strong><strong>${escapeHtml(expense.amount)}</strong></div><p>${escapeHtml(expense.meta)}</p></div>`).join("")}
      <button class="primary full" type="button" data-dialog="expense">+ Add expense</button>`;
  } else if (state.screen === "chores") {
    title.textContent = "Chores";
    screen.innerHTML = `
      <h2 class="section-title">This week</h2>
      ${state.chores.map(chore => `
        <button class="check-row ${chore.done ? "done" : ""}" type="button" data-chore="${chore.id}">
          <span class="checkbox">${chore.done ? "✓" : ""}</span>
          <span><strong class="check-name">${escapeHtml(chore.name)}</strong><br><small>${escapeHtml(chore.assignee)}</small></span>
          <span class="pill">${escapeHtml(chore.due)}</span>
        </button>`).join("")}
      <h2 class="section-title">Action</h2>
      <button class="primary full" type="button" data-dialog="chore">+ Add chore</button>`;
  } else if (state.screen === "shopping") {
    title.textContent = "Shopping";
    screen.innerHTML = `
      <h2 class="section-title">Groceries</h2>
      ${state.shopping.map(item => `
        <button class="check-row ${item.bought ? "done" : ""}" type="button" data-item="${item.id}">
          <span class="checkbox">${item.bought ? "✓" : ""}</span>
          <span class="check-name">${escapeHtml(item.name)}</span>
          ${item.low ? '<span class="pill">Low</span>' : '<span></span>'}
        </button>`).join("")}
      <button class="primary full" type="button" data-dialog="item">+ Add item</button>`;
  } else {
    title.textContent = "House";
    screen.innerHTML = `
      <h2 class="section-title">Maple House</h2>
      <div class="card card-row"><strong>Members</strong><span class="pill">3 people</span></div>
      <button class="settings-row" type="button" data-dialog="invite"><span>House rules</span><span>›</span></button>
      <button class="settings-row" type="button" data-dialog="invite"><span>Supplies</span><span>3 ›</span></button>
      <button class="settings-row" type="button" data-dialog="invite"><span>Away dates</span><span>›</span></button>
      <button class="settings-row" type="button" data-dialog="invite"><span>Invite a housemate</span><span>›</span></button>
      <h2 class="section-title">Appearance</h2>
      <div class="theme-options" aria-label="Theme">
        ${["system", "light", "dark"].map(choice => `<button class="theme-option ${state.themeChoice === choice ? "active" : ""}" type="button" data-theme="${choice}">${choice[0].toUpperCase() + choice.slice(1)}</button>`).join("")}
      </div>
      <button class="settings-row" type="button" data-action="settings"><span>Settings</span><span>›</span></button>`;
  }
  screen.scrollTop = 0;
  screen.focus({ preventScroll: true });
}

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  state.screen = tab.dataset.screen;
  render();
}));

screen.addEventListener("click", event => {
  const dialogButton = event.target.closest("[data-dialog]");
  if (dialogButton) openDialog(dialogButton.dataset.dialog);

  const actionButton = event.target.closest("[data-action]");
  if (actionButton?.dataset.action === "open-money") { state.screen = "money"; render(); }
  if (actionButton?.dataset.action === "open-shopping") { state.screen = "shopping"; render(); }
  if (actionButton?.dataset.action === "open-chore") { state.screen = "chores"; render(); }
  if (actionButton?.dataset.action === "settings") openSettings();

  const choreButton = event.target.closest("[data-chore]");
  if (choreButton) {
    const chore = state.chores.find(item => item.id === Number(choreButton.dataset.chore));
    chore.done = !chore.done;
    render();
    showToast(chore.done ? `${chore.name} completed` : `${chore.name} restored`);
  }

  const itemButton = event.target.closest("[data-item]");
  if (itemButton) {
    const item = state.shopping.find(entry => entry.id === Number(itemButton.dataset.item));
    item.bought = !item.bought;
    render();
    if (item.bought) showToast(`${item.name} bought — add it as a cost?`);
  }

  const themeButton = event.target.closest("[data-theme]");
  if (themeButton) setTheme(themeButton.dataset.theme);
});

dialog.addEventListener("click", event => {
  const segment = event.target.closest(".segment");
  if (segment) {
    segment.parentElement.querySelectorAll(".segment").forEach(button => button.classList.remove("active"));
    segment.classList.add("active");
  }
});

dialog.addEventListener("close", () => {
  const value = dialog.returnValue;
  if (value === "save-expense") {
    const amount = dialog.querySelector("#amount")?.value || "60.00";
    const description = dialog.querySelector("#description")?.value || "Supplies";
    state.expenses.unshift({ name: description, amount: `$${amount}`, meta: "Paid by You" });
    state.screen = "money";
    render();
    showToast("Expense added");
  } else if (value === "save-settlement") {
    showToast("Payment recorded");
  } else if (value === "save-chore") {
    const name = dialog.querySelector("#chore-name")?.value.trim();
    if (name) state.chores.push({ id: Date.now(), name, assignee: "You", due: "Next", done: false });
    state.screen = "chores";
    render();
    showToast("Chore rotation created");
  } else if (value === "save-item") {
    const name = dialog.querySelector("#item-name")?.value.trim();
    if (name) state.shopping.push({ id: Date.now(), name, bought: false, low: false });
    state.screen = "shopping";
    render();
    showToast("Shopping item added");
  } else if (value === "copy-code") {
    navigator.clipboard?.writeText("MAPLE-7K3P");
    showToast("Invite code copied");
  }
});

function openSettings() {
  dialogTitle.textContent = "Settings";
  dialogContent.innerHTML = `
    <h3>Appearance</h3>
    <div class="theme-options">
      ${["system", "light", "dark"].map(choice => `<button class="theme-option ${state.themeChoice === choice ? "active" : ""}" type="button" data-dialog-theme="${choice}">${choice[0].toUpperCase() + choice.slice(1)}</button>`).join("")}
    </div>
    <button class="settings-row" type="button"><span>Notifications</span><span>On ›</span></button>
    <button class="settings-row" type="button"><span>Export data</span><span>›</span></button>
    <button class="settings-row" type="button"><span>Sign out</span><span>›</span></button>
    <button class="danger-button full" type="submit" value="cancel">Delete account</button>`;
  dialog.showModal();
  dialogContent.querySelectorAll("[data-dialog-theme]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      setTheme(button.dataset.dialogTheme);
      dialogContent.querySelectorAll("[data-dialog-theme]").forEach(option => option.classList.toggle("active", option === button));
    });
  });
}

document.querySelector("#theme-button").addEventListener("click", openSettings);
document.querySelector("#skip-link").addEventListener("click", () => { state.screen = "home"; render(); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

applyTheme();
render();
