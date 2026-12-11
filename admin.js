(function () {
  const cfg = window.BIZIM_MEKAN_CONFIG || {};
  const configured =
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("BURAYA_") &&
    !cfg.SUPABASE_ANON_KEY.includes("BURAYA_");

  const configWarning = document.getElementById("configWarning");
  const loginView = document.getElementById("loginView");
  const dashboardView = document.getElementById("dashboardView");
  const logoutBtn = document.getElementById("logoutBtn");
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const seedBox = document.getElementById("seedBox");
  const seedBtn = document.getElementById("seedBtn");
  const statusToast = document.getElementById("statusToast");

  const filterCategory = document.getElementById("filterCategory");
  const productsList = document.getElementById("productsList");
  const categoriesList = document.getElementById("categoriesList");
  const addCategoryForm = document.getElementById("addCategoryForm");
  const newCategoryName = document.getElementById("newCategoryName");

  const productModal = document.getElementById("productModal");
  const productForm = document.getElementById("productForm");
  const pmTitle = document.getElementById("pmTitle");
  const pmId = document.getElementById("pmId");
  const pmCategory = document.getElementById("pmCategory");
  const pmName = document.getElementById("pmName");
  const pmPrice = document.getElementById("pmPrice");
  const pmIsSet = document.getElementById("pmIsSet");
  const setFieldsWrap = document.getElementById("setFieldsWrap");
  const ingredientsEditor = document.getElementById("ingredientsEditor");
  const addIngredientBtn = document.getElementById("addIngredientBtn");
  const pmNote = document.getElementById("pmNote");
  const pmFileInput = document.getElementById("pmFileInput");
  const pmImagePreview = document.getElementById("pmImagePreview");
  const pmRemoveImgBtn = document.getElementById("pmRemoveImgBtn");
  const pmIsActive = document.getElementById("pmIsActive");
  const pmSaveBtn = document.getElementById("pmSaveBtn");
  const pmCancelBtn = document.getElementById("pmCancelBtn");

  const catModal = document.getElementById("catModal");
  const editCategoryForm = document.getElementById("editCategoryForm");
  const ecId = document.getElementById("ecId");
  const ecName = document.getElementById("ecName");
  const ecCancelBtn = document.getElementById("ecCancelBtn");

  const qrUrlInput = document.getElementById("qrUrlInput");
  const qrCanvasWrap = document.getElementById("qrCanvasWrap");
  const generateQrBtn = document.getElementById("generateQrBtn");
  const downloadQrBtn = document.getElementById("downloadQrBtn");
  const printQrBtn = document.getElementById("printQrBtn");
  const changePasswordForm = document.getElementById("changePasswordForm");

  let supabaseClient = null;
  let categories = [];
  let products = [];
  let pendingImageUrl = "";
  let pendingRemoveImage = false;

  if (!configured) {
    configWarning.style.display = "block";
    loginView.style.display = "none";
    return;
  }

  supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  function showToast(msg, isErr = false) {
    statusToast.textContent = msg;
    statusToast.className = isErr ? "alert" : "alert alert-ok";
    statusToast.style.display = "block";
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      statusToast.style.display = "none";
    }, 3500);
  }

  function makeSlug(str) {
    return (
      str
        .toLowerCase()
        .replace(/ə/g, "e")
        .replace(/ş/g, "s")
        .replace(/ç/g, "c")
        .replace(/ğ/g, "g")
        .replace(/ö/g, "o")
        .replace(/ü/g, "u")
        .replace(/ı/g, "i")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "kat-" + Date.now()
    );
  }

  async function initAuth() {
    const { data } = await supabaseClient.auth.getSession();
    if (data.session) {
      enterDashboard();
    } else {
      loginView.style.display = "block";
      dashboardView.style.display = "none";
      logoutBtn.style.display = "none";
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.style.display = "none";
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      loginError.textContent = "E-poçt və ya şifrə yanlışdır.";
      loginError.style.display = "block";
      return;
    }
    enterDashboard();
  });

  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    location.reload();
  });

  async function enterDashboard() {
    loginView.style.display = "none";
    dashboardView.style.display = "block";
    logoutBtn.style.display = "inline-flex";

    const defaultMenuUrl = window.location.href.replace(/admin\.html.*$/i, "index.html");
    qrUrlInput.value = defaultMenuUrl;
    renderQr(defaultMenuUrl);

    await fetchAllData();
  }

  async function fetchAllData() {
    const [cRes, pRes] = await Promise.all([
      supabaseClient.from("categories").select("*").order("sort_order", { ascending: true }),
      supabaseClient.from("products").select("*").order("sort_order", { ascending: true })
    ]);

    if (cRes.error || pRes.error) {
      showToast("Məlumatları yükləmək mümkün olmadı.", true);
      return;
    }

    categories = cRes.data || [];
    products = pRes.data || [];
    seedBox.style.display = categories.length === 0 ? "block" : "none";

    renderCategoryDropdowns();
    renderCategoriesList();
    renderProductsList();
  }

  seedBtn.addEventListener("click", async () => {
    seedBtn.disabled = true;
    seedBtn.textContent = "Yüklənir...";
    try {
      const def = window.DEFAULT_MENU_DATA;
      const { data: insertedCats, error: catErr } = await supabaseClient
        .from("categories")
        .insert(def.categories)
        .select();

      if (catErr) throw catErr;

      const slugToId = new Map(insertedCats.map((c) => [c.slug, c.id]));
      const prodPayload = def.products.map((p) => ({
        category_id: slugToId.get(p.category_slug),
        name: p.name,
        price_text: p.price_text,
        is_set: p.is_set,
        ingredients: p.ingredients,
        note: p.note,
        image_url: "",
        visual_key: p.visual_key,
        sort_order: p.sort_order,
        is_active: p.is_active
      }));

      const { error: prodErr } = await supabaseClient.from("products").insert(prodPayload);
      if (prodErr) throw prodErr;

      showToast("Standart menyu bazaya uğurla yükləndi!");
      await fetchAllData();
    } catch (err) {
      showToast("Xəta: " + err.message, true);
    } finally {
      seedBtn.disabled = false;
      seedBtn.textContent = "Standart Menyunu Bazaya Yüklə";
    }
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => (p.style.display = "none"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).style.display = "block";
    });
  });

  function renderCategoryDropdowns() {
    const prevFilter = filterCategory.value;
    filterCategory.innerHTML =
      `<option value="all">Bütün kateqoriyalar</option>` +
      categories.map((c) => `<option value="${c.id}">${window.escapeHtml(c.name)}</option>`).join("");
    if ([...filterCategory.options].some((o) => o.value === prevFilter)) {
      filterCategory.value = prevFilter;
    }

    pmCategory.innerHTML = categories
      .map((c) => `<option value="${c.id}">${window.escapeHtml(c.name)}</option>`)
      .join("");
  }

  filterCategory.addEventListener("change", renderProductsList);

  function renderCategoriesList() {
    const esc = window.escapeHtml;
    categoriesList.innerHTML = categories
      .map((cat, idx) => {
        const count = products.filter((p) => p.category_id === cat.id).length;
        return `
        <div class="admin-item ${cat.is_active ? "" : "hidden-item"}">
          <div class="admin-item-info">
            <div>
              <strong>${esc(cat.name)}</strong>
              ${cat.is_active ? "" : `<span class="badge-hidden">Gizli</span>`}
              <div style="font-size:13px;color:#a1a1aa;">${count} məhsul</div>
            </div>
          </div>
          <div class="admin-actions">
            <button class="btn btn-sm" onclick="moveCategory('${cat.id}', -1)" ${idx === 0 ? "disabled" : ""}>↑</button>
            <button class="btn btn-sm" onclick="moveCategory('${cat.id}', 1)" ${idx === categories.length - 1 ? "disabled" : ""}>↓</button>
            <button class="btn btn-sm" onclick="openEditCategory('${cat.id}')">Adını dəyiş</button>
            <button class="btn btn-sm" onclick="toggleCategoryActive('${cat.id}')">${cat.is_active ? "Gizlət" : "Aktiv et"}</button>
            <button class="btn btn-sm btn-danger" onclick="deleteCategory('${cat.id}')">Sil</button>
          </div>
        </div>`;
      })
      .join("");
  }

  addCategoryForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = newCategoryName.value.trim();
    if (!name) return;
    const maxOrder = categories.reduce((m, c) => Math.max(m, c.sort_order), -1);
    const { error } = await supabaseClient.from("categories").insert({
      name,
      slug: makeSlug(name),
      sort_order: maxOrder + 1,
      is_active: true
    });
    if (error) return showToast("Kateqoriya əlavə edilmədi: " + error.message, true);
    newCategoryName.value = "";
    showToast("Yeni kateqoriya yaradıldı.");
    await fetchAllData();
  });

  window.openEditCategory = (id) => {
    const cat = categories.find((c) => c.id === id);
    if (!cat) return;
    ecId.value = cat.id;
    ecName.value = cat.name;
    catModal.classList.add("open");
  };

  ecCancelBtn.addEventListener("click", () => catModal.classList.remove("open"));
  editCategoryForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await supabaseClient
      .from("categories")
      .update({ name: ecName.value.trim() })
      .eq("id", ecId.value);
    if (error) return showToast("Xəta: " + error.message, true);
    catModal.classList.remove("open");
    showToast("Kateqoriya adı yeniləndi.");
    await fetchAllData();
  });

  window.toggleCategoryActive = async (id) => {
    const cat = categories.find((c) => c.id === id);
    if (!cat) return;
    await supabaseClient.from("categories").update({ is_active: !cat.is_active }).eq("id", id);
    showToast(cat.is_active ? "Kateqoriya gizlədildi." : "Kateqoriya aktivləşdirildi.");
    await fetchAllData();
  };

  window.deleteCategory = async (id) => {
    if (!confirm("Bu kateqoriyanı və içindəki bütün məhsulları silmək istədiyinizə əminsiniz?")) return;
    await supabaseClient.from("categories").delete().eq("id", id);
    showToast("Kateqoriya silindi.");
    await fetchAllData();
  };

  window.moveCategory = async (id, dir) => {
    const idx = categories.findIndex((c) => c.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= categories.length) return;

    const a = categories[idx];
    const b = categories[targetIdx];
    await Promise.all([
      supabaseClient.from("categories").update({ sort_order: targetIdx }).eq("id", a.id),
      supabaseClient.from("categories").update({ sort_order: idx }).eq("id", b.id)
    ]);
    await fetchAllData();
  };

  function renderProductsList() {
    const esc = window.escapeHtml;
    const selectedCat = filterCategory.value;
    const catMap = new Map(categories.map((c) => [c.id, c.name]));

    const filtered = selectedCat === "all"
      ? products
      : products.filter((p) => p.category_id === selectedCat);

    if (filtered.length === 0) {
      productsList.innerHTML = `<p style="color:#a1a1aa;text-align:center;padding:20px 0;">Bu bölmədə məhsul yoxdur.</p>`;
      return;
    }

    productsList.innerHTML = filtered
      .map((p) => {
        const catItems = products.filter((x) => x.category_id === p.category_id);
        const pos = catItems.findIndex((x) => x.id === p.id);
        return `
        <div class="admin-item ${p.is_active ? "" : "hidden-item"}">
          <div class="admin-item-info">
            <div class="admin-thumb">${window.renderProductVisualHtml(p)}</div>
            <div>
              <strong>${esc(p.name)}</strong>
              ${p.is_active ? "" : `<span class="badge-hidden">Gizli</span>`}
              <div style="font-size:13px;color:#ef4444;font-weight:700;">${esc(p.price_text)} ₼
                <span style="color:#a1a1aa;font-weight:500;">• ${esc(catMap.get(p.category_id) || "")}</span>
              </div>
            </div>
          </div>
          <div class="admin-actions">
            <button class="btn btn-sm" onclick="moveProduct('${p.id}', -1)" ${pos === 0 ? "disabled" : ""}>↑</button>
            <button class="btn btn-sm" onclick="moveProduct('${p.id}', 1)" ${pos === catItems.length - 1 ? "disabled" : ""}>↓</button>
            <button class="btn btn-sm" onclick="openProductModal('${p.id}')">Redaktə et</button>
            <button class="btn btn-sm" onclick="toggleProductActive('${p.id}')">${p.is_active ? "Gizlət" : "Aktiv et"}</button>
            <button class="btn btn-sm btn-danger" onclick="deleteProduct('${p.id}')">Sil</button>
          </div>
        </div>`;
      })
      .join("");
  }

  window.moveProduct = async (id, dir) => {
    const item = products.find((p) => p.id === id);
    if (!item) return;
    const catItems = products.filter((p) => p.category_id === item.category_id);
    const idx = catItems.findIndex((p) => p.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= catItems.length) return;

    const a = catItems[idx];
    const b = catItems[targetIdx];
    await Promise.all([
      supabaseClient.from("products").update({ sort_order: targetIdx }).eq("id", a.id),
      supabaseClient.from("products").update({ sort_order: idx }).eq("id", b.id)
    ]);
    await fetchAllData();
  };

  window.toggleProductActive = async (id) => {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    await supabaseClient.from("products").update({ is_active: !p.is_active }).eq("id", id);
    showToast(p.is_active ? "Məhsul gizlədildi." : "Məhsul yenidən aktivləşdirildi.");
    await fetchAllData();
  };

  window.deleteProduct = async (id) => {
    if (!confirm("Bu məhsulu menyudan silmək istədiyinizə əminsiniz?")) return;
    await supabaseClient.from("products").delete().eq("id", id);
    showToast("Məhsul silindi.");
    await fetchAllData();
  };

  document.getElementById("addProductBtn").addEventListener("click", () => openProductModal(null));
  pmCancelBtn.addEventListener("click", () => productModal.classList.remove("open"));

  pmIsSet.addEventListener("change", () => {
    setFieldsWrap.style.display = pmIsSet.checked ? "block" : "none";
  });

  function addIngredientRow(value = "") {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:6px;";
    row.innerHTML = `
      <input type="text" class="input ing-input" placeholder="Məs: Çay × 2" value="${window.escapeHtml(value)}" />
      <button type="button" class="btn btn-sm btn-danger">✕</button>
    `;
    row.querySelector("button").addEventListener("click", () => row.remove());
    ingredientsEditor.appendChild(row);
  }

  addIngredientBtn.addEventListener("click", () => addIngredientRow(""));

  window.openProductModal = (id) => {
    if (categories.length === 0) {
      alert("Əvvəlcə ən azı bir kateqoriya yaradın.");
      return;
    }

    pmFileInput.value = "";
    pendingRemoveImage = false;
    ingredientsEditor.innerHTML = "";

    if (!id) {
      pmTitle.textContent = "Yeni Məhsul / Set Əlavə Et";
      pmId.value = "";
      pmCategory.value = filterCategory.value !== "all" ? filterCategory.value : categories[0].id;
      pmName.value = "";
      pmPrice.value = "";
      pmIsSet.checked = false;
      setFieldsWrap.style.display = "none";
      pmNote.value = "";
      pmIsActive.checked = true;
      pendingImageUrl = "";
      pmImagePreview.innerHTML = "";
      addIngredientRow("");
    } else {
      const p = products.find((x) => x.id === id);
      if (!p) return;
      pmTitle.textContent = "Məhsulu Redaktə Et";
      pmId.value = p.id;
      pmCategory.value = p.category_id;
      pmName.value = p.name;
      pmPrice.value = p.price_text;
      pmIsSet.checked = !!p.is_set;
      setFieldsWrap.style.display = p.is_set ? "block" : "none";
      pmNote.value = p.note || "";
      pmIsActive.checked = !!p.is_active;
      pendingImageUrl = p.image_url || "";
      pmImagePreview.innerHTML = window.renderProductVisualHtml(p);

      const ings = Array.isArray(p.ingredients) ? p.ingredients : [];
      if (ings.length) ings.forEach((line) => addIngredientRow(line));
      else addIngredientRow("");
    }

    productModal.classList.add("open");
  };

  pmFileInput.addEventListener("change", () => {
    const file = pmFileInput.files[0];
    if (!file) return;
    pendingRemoveImage = false;
    const url = URL.createObjectURL(file);
    pmImagePreview.innerHTML = `<img src="${url}" class="product-img" alt="Önizləmə" />`;
  });

  pmRemoveImgBtn.addEventListener("click", () => {
    pmFileInput.value = "";
    pendingImageUrl = "";
    pendingRemoveImage = true;
    pmImagePreview.innerHTML = "";
  });

  function compressImage(file, maxDim = 1000) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("Şəkil emal edilə bilmədi."));
          },
          "image/jpeg",
          0.85
        );
      };
      img.onerror = () => reject(new Error("Şəkil oxunmadı."));
      img.src = objUrl;
    });
  }

  productForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    pmSaveBtn.disabled = true;
    pmSaveBtn.textContent = "Saxlanılır...";

    try {
      let imageUrl = pendingRemoveImage ? "" : pendingImageUrl;
      const file = pmFileInput.files[0];

      if (file) {
        const blob = await compressImage(file);
        const fileName = `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
        const { error: upErr } = await supabaseClient.storage
          .from("menu-images")
          .upload(fileName, blob, { contentType: "image/jpeg", upsert: false });

        if (upErr) throw upErr;
        const { data: pub } = supabaseClient.storage.from("menu-images").getPublicUrl(fileName);
        imageUrl = pub.publicUrl;
      }

      const ingredients = pmIsSet.checked
        ? [...ingredientsEditor.querySelectorAll(".ing-input")]
            .map((inp) => inp.value.trim())
            .filter(Boolean)
        : [];

      const payload = {
        category_id: pmCategory.value,
        name: pmName.value.trim(),
        price_text: pmPrice.value.trim(),
        is_set: pmIsSet.checked,
        ingredients,
        note: pmIsSet.checked ? pmNote.value.trim() : "",
        image_url: imageUrl,
        is_active: pmIsActive.checked
      };

      if (pmId.value) {
        const { error } = await supabaseClient.from("products").update(payload).eq("id", pmId.value);
        if (error) throw error;
        showToast("Məhsul yeniləndi.");
      } else {
        const catItems = products.filter((p) => p.category_id === payload.category_id);
        const maxOrder = catItems.reduce((m, p) => Math.max(m, p.sort_order), -1);
        payload.sort_order = maxOrder + 1;
        const { error } = await supabaseClient.from("products").insert(payload);
        if (error) throw error;
        showToast("Yeni məhsul əlavə edildi.");
      }

      productModal.classList.remove("open");
      await fetchAllData();
    } catch (err) {
      showToast("Xəta: " + err.message, true);
    } finally {
      pmSaveBtn.disabled = false;
      pmSaveBtn.textContent = "Yadda saxla";
    }
  });

  function renderQr(url) {
    qrCanvasWrap.innerHTML = "";
    if (!url || !window.QRCode) return;
    new QRCode(qrCanvasWrap, {
      text: url,
      width: 240,
      height: 240,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  }

  generateQrBtn.addEventListener("click", () => {
    renderQr(qrUrlInput.value.trim());
    showToast("QR kod yeniləndi.");
  });

  downloadQrBtn.addEventListener("click", () => {
    const canvas = qrCanvasWrap.querySelector("canvas");
    const img = qrCanvasWrap.querySelector("img");
    let dataUrl = "";

    if (canvas) {
      dataUrl = canvas.toDataURL("image/png");
    } else if (img && img.src) {
      dataUrl = img.src;
    }

    if (!dataUrl) {
      showToast("QR kod hələ hazır deyil.", true);
      return;
    }

    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = "bizim-mekan-lounge-qr.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

  printQrBtn.addEventListener("click", () => {
    window.print();
  });

  changePasswordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p1 = document.getElementById("newPass").value;
    const p2 = document.getElementById("newPassConfirm").value;

    if (p1.length < 6) {
      showToast("Şifrə ən azı 6 simvol olmalıdır.", true);
      return;
    }
    if (p1 !== p2) {
      showToast("Şifrələr uyğun gəlmir.", true);
      return;
    }

    const { error } = await supabaseClient.auth.updateUser({ password: p1 });
    if (error) {
      showToast("Şifrə yenilənmədi: " + error.message, true);
      return;
    }

    changePasswordForm.reset();
    showToast("Giriş şifrəsi uğurla yeniləndi!");
  });

  initAuth();
})();
