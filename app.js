(function () {
  const categoryNav = document.getElementById("categoryNav");
  const menuContainer = document.getElementById("menuContainer");
  const detailModal = document.getElementById("detailModal");
  const modalMedia = document.getElementById("modalMedia");
  const modalTitle = document.getElementById("modalTitle");
  const modalPrice = document.getElementById("modalPrice");
  const modalIngredients = document.getElementById("modalIngredients");
  const modalNote = document.getElementById("modalNote");
  const modalCloseBtn = document.getElementById("modalCloseBtn");

  let renderedCategories = [];
  let productsByCategory = new Map();

  function isSupabaseConfigured() {
    const cfg = window.BIZIM_MEKAN_CONFIG || {};
    return (
      cfg.SUPABASE_URL &&
      cfg.SUPABASE_ANON_KEY &&
      !cfg.SUPABASE_URL.includes("BURAYA_") &&
      !cfg.SUPABASE_ANON_KEY.includes("BURAYA_")
    );
  }

  async function loadMenu() {
    if (isSupabaseConfigured() && window.supabase) {
      try {
        const client = window.supabase.createClient(
          window.BIZIM_MEKAN_CONFIG.SUPABASE_URL,
          window.BIZIM_MEKAN_CONFIG.SUPABASE_ANON_KEY
        );

        const [catRes, prodRes] = await Promise.all([
          client
            .from("categories")
            .select("*")
            .eq("is_active", true)
            .order("sort_order", { ascending: true }),
          client
            .from("products")
            .select("*")
            .eq("is_active", true)
            .order("sort_order", { ascending: true })
        ]);

        if (!catRes.error && !prodRes.error && catRes.data.length > 0) {
          renderMenu(catRes.data, prodRes.data);
          return;
        }
      } catch (err) {
        console.warn("Supabase yükləmə xətası, standart menyu göstərilir:", err);
      }
    }

    const def = window.DEFAULT_MENU_DATA;
    const cats = def.categories.map((c, i) => ({ ...c, id: c.slug, sort_order: i }));
    const prods = def.products.map((p, i) => ({
      ...p,
      id: "def-" + i,
      category_id: p.category_slug
    }));
    renderMenu(cats, prods);
  }

  function renderMenu(categories, products) {
    const esc = window.escapeHtml;
    productsByCategory = new Map();

    products.forEach((p) => {
      if (!productsByCategory.has(p.category_id)) {
        productsByCategory.set(p.category_id, []);
      }
      productsByCategory.get(p.category_id).push(p);
    });

    renderedCategories = categories.filter(
      (c) => (productsByCategory.get(c.id) || []).length > 0
    );

    if (renderedCategories.length === 0) {
      menuContainer.innerHTML = `<p style="text-align:center;color:#a1a1aa;padding:40px 0;">Hazırda aktiv məhsul yoxdur.</p>`;
      return;
    }

    categoryNav.innerHTML = renderedCategories
      .map(
        (cat, idx) =>
          `<button type="button" class="cat-pill ${idx === 0 ? "active" : ""}" data-target="sec-${esc(cat.id)}">${esc(cat.name)}</button>`
      )
      .join("");

    menuContainer.innerHTML = renderedCategories
      .map((cat) => {
        const items = productsByCategory.get(cat.id) || [];
        const hasSets = items.some((item) => item.is_set);
        const gridClass = hasSets ? "sets-grid" : "products-grid";

        return `
        <section id="sec-${esc(cat.id)}" class="menu-section" data-cat-id="${esc(cat.id)}">
          <div class="section-header">
            <h2 class="section-title">${esc(cat.name)}</h2>
            <span class="section-count">${items.length} məhsul</span>
          </div>
          <div class="${gridClass}">
            ${items.map((item) => renderCard(item)).join("")}
          </div>
        </section>`;
      })
      .join("");

    attachInteractions(products);
  }

  function renderCard(item) {
    const esc = window.escapeHtml;
    const visual = window.renderProductVisualHtml(item);
    const ings = Array.isArray(item.ingredients) ? item.ingredients : [];

    if (item.is_set) {
      return `
      <article class="card set-card" data-product-id="${esc(item.id)}">
        <div class="card-media">
          ${visual}
          <div class="price-badge">${esc(item.price_text)} ₼</div>
        </div>
        <div class="card-body">
          <h3 class="card-title">${esc(item.name)}</h3>
          ${
            ings.length
              ? `<ul class="set-ingredients">${ings.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`
              : ""
          }
          ${item.note ? `<p class="set-note">${esc(item.note)}</p>` : ""}
        </div>
      </article>`;
    }

    return `
    <article class="card product-card" data-product-id="${esc(item.id)}">
      <div class="card-media">
        ${visual}
        <div class="price-badge">${esc(item.price_text)} ₼</div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(item.name)}</h3>
      </div>
    </article>`;
  }

  function attachInteractions(allProducts) {
    const productMap = new Map(allProducts.map((p) => [String(p.id), p]));

    categoryNav.querySelectorAll(".cat-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetEl = document.getElementById(btn.dataset.target);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    menuContainer.querySelectorAll(".card").forEach((card) => {
      card.addEventListener("click", () => {
        const item = productMap.get(card.dataset.productId);
        if (item) openModal(item);
      });
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            categoryNav.querySelectorAll(".cat-pill").forEach((pill) => {
              const active = pill.dataset.target === id;
              pill.classList.toggle("active", active);
              if (active) {
                pill.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
              }
            });
          }
        });
      },
      { rootMargin: "-25% 0px -65% 0px", threshold: 0 }
    );

    document.querySelectorAll(".menu-section").forEach((sec) => observer.observe(sec));
  }

  function openModal(item) {
    modalMedia.innerHTML = window.renderProductVisualHtml(item);
    modalTitle.textContent = item.name;
    modalPrice.textContent = `${item.price_text} ₼`;

    const ings = Array.isArray(item.ingredients) ? item.ingredients : [];
    modalIngredients.innerHTML = ings.map((x) => `<li>${window.escapeHtml(x)}</li>`).join("");
    modalIngredients.style.display = ings.length ? "flex" : "none";

    if (item.note) {
      modalNote.textContent = item.note;
      modalNote.style.display = "block";
    } else {
      modalNote.style.display = "none";
    }

    detailModal.classList.add("open");
  }

  modalCloseBtn.addEventListener("click", () => detailModal.classList.remove("open"));
  detailModal.addEventListener("click", (e) => {
    if (e.target === detailModal) detailModal.classList.remove("open");
  });

  loadMenu();
})();
