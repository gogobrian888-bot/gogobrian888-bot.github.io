(function () {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      const target = document.querySelector(btn.getAttribute("data-copy"));
      if (!target) return;
      const text = target.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        const original = btn.textContent;
        btn.textContent = "已複製";
        setTimeout(function () { btn.textContent = original; }, 1600);
      } catch (err) {
        window.prompt("請手動複製以下內容", text);
      }
    });
  });

  const search = document.querySelector("[data-paper-search]");
  const tabs = document.querySelectorAll("[data-paper-filter]");
  const cards = document.querySelectorAll("[data-paper-card]");
  const empty = document.querySelector("[data-paper-empty]");
  if (!cards.length) return;

  let active = "all";
  function apply() {
    const q = (search && search.value || "").trim().toLowerCase();
    let shown = 0;
    cards.forEach(function (card) {
      const hay = (card.getAttribute("data-search") || "").toLowerCase();
      const cat = card.getAttribute("data-category") || "";
      const matchCat = active === "all" || cat === active;
      const matchQ = !q || hay.includes(q);
      const visible = matchCat && matchQ;
      card.hidden = !visible;
      if (visible) shown += 1;
    });
    if (empty) empty.hidden = shown !== 0;
    const count = document.querySelector("[data-paper-count]");
    if (count) count.textContent = "目前顯示 " + shown + " 篇。";
  }
  if (search) search.addEventListener("input", apply);
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      active = tab.getAttribute("data-paper-filter") || "all";
      tabs.forEach(function (other) {
        other.setAttribute("aria-pressed", other === tab ? "true" : "false");
      });
      apply();
    });
  });
})();
