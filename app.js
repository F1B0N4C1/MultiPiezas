const WHATSAPP_NUMBER = "59173617867";

let selected = new Set();
let currentFilter = "todos";

const grid = document.getElementById("productGrid");

const CHECK_ICON = '<svg width="16" height="16" fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>';

function createProductCard(p, isSelected) {
  const card = document.createElement("div");
  card.className = `card ${isSelected ? "selected" : ""}`;
  card.dataset.id = p.id;

  const media = document.createElement("div");
  media.className = "card-media";

  const img = document.createElement("img");
  img.src = p.img;
  img.alt = p.name;
  img.width = 400;
  img.height = 400;
  img.loading = "lazy";

  const catBadge = document.createElement("span");
  catBadge.className = `cat-badge ${p.cat}`;
  catBadge.textContent = p.cat === "auto" ? "Auto" : "Moto";

  const checkDot = document.createElement("div");
  checkDot.className = "check-dot";
  if (isSelected) checkDot.innerHTML = CHECK_ICON;

  media.append(img, catBadge, checkDot);

  const body = document.createElement("div");
  body.className = "card-body";

  const name = document.createElement("h4");
  name.textContent = p.name;

  const desc = document.createElement("p");
  desc.className = "desc";
  desc.textContent = p.desc;

  const footer = document.createElement("div");
  footer.className = "card-footer";

  const price = document.createElement("span");
  price.className = "price";
  price.textContent = p.price;

  const status = document.createElement("span");
  status.className = "status";
  status.textContent = isSelected ? "Seleccionado ✓" : "Tocar para agregar";

  footer.append(price, status);
  body.append(name, desc, footer);
  card.append(media, body);

  card.addEventListener("click", () => toggleProduct(p.id));
  return card;
}

function renderProducts() {
  grid.innerHTML = "";
  const filtered = products.filter(p => currentFilter === "todos" || p.cat === currentFilter);
  const fragment = document.createDocumentFragment();
  filtered.forEach(p => fragment.appendChild(createProductCard(p, selected.has(p.id))));
  grid.appendChild(fragment);
}

function toggleProduct(id) {
  if (selected.has(id)) selected.delete(id); else selected.add(id);
  renderProducts();
  updateCartUI();
}

function updateCartUI() {
  const count = selected.size;
  const badge = document.getElementById("cartBadge");
  const floatCount = document.getElementById("whatsappFloatCount");
  const floatBtn = document.getElementById("whatsappFloat");
  const floatText = document.getElementById("whatsappFloatText");

  if (count > 0) {
    badge.textContent = count; badge.classList.remove("hidden");
    floatCount.textContent = count; floatCount.classList.remove("hidden");
    floatText.textContent = `Enviar ${count} ${count === 1 ? "item" : "items"}`;
    floatBtn.setAttribute("aria-label", "Enviar pedido por WhatsApp");
  } else {
    badge.classList.add("hidden");
    floatCount.classList.add("hidden");
    floatText.textContent = "Consultanos por WhatsApp";
    floatBtn.setAttribute("aria-label", "Consultar por WhatsApp");
  }
}

// Filtros
document.querySelectorAll("#filterContainer .pill").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#filterContainer .pill").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    renderProducts();
  });
});

// Modal
const modal = document.getElementById("cartModal");
document.getElementById("openCartBtn").addEventListener("click", openModal);
document.getElementById("closeModal").addEventListener("click", closeModal);
modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

const REMOVE_ICON = '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>';

function createCartRow(p) {
  const row = document.createElement("div");
  row.className = "cart-row";

  const img = document.createElement("img");
  img.src = p.img;
  img.width = 56;
  img.height = 56;
  img.alt = p.name;
  img.loading = "lazy";

  const info = document.createElement("div");
  info.className = "cart-row-info";

  const name = document.createElement("p");
  name.textContent = p.name;
  const desc = document.createElement("p");
  desc.className = "desc";
  desc.textContent = p.desc;
  const price = document.createElement("p");
  price.className = "price";
  price.textContent = p.price;
  info.append(name, desc, price);

  const removeBtn = document.createElement("button");
  removeBtn.className = "remove-btn";
  removeBtn.setAttribute("aria-label", `Quitar ${p.name}`);
  removeBtn.innerHTML = REMOVE_ICON;
  removeBtn.addEventListener("click", e => {
    e.stopPropagation();
    toggleProduct(p.id);
    openModal();
  });

  row.append(img, info, removeBtn);
  return row;
}

let lastFocusedElement = null;

function getFocusableElements() {
  return [...modal.querySelectorAll('button, input, textarea, [href], [tabindex]:not([tabindex="-1"])')]
    .filter(el => !el.disabled && el.offsetParent !== null);
}

function trapFocus(e) {
  if (e.key !== "Tab") return;
  const focusable = getFocusableElements();
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

function openModal() {
  if (selected.size === 0) return;
  lastFocusedElement = document.activeElement;

  const container = document.getElementById("cartItems");
  container.innerHTML = "";
  const fragment = document.createDocumentFragment();
  [...selected].forEach(id => fragment.appendChild(createCartRow(products.find(x => x.id === id))));
  container.appendChild(fragment);

  modal.classList.remove("hidden");
  modal.addEventListener("keydown", trapFocus);
  document.getElementById("closeModal").focus();
}

function closeModal() {
  modal.classList.add("hidden");
  modal.removeEventListener("keydown", trapFocus);
  if (lastFocusedElement) lastFocusedElement.focus();
}

document.getElementById("clearCart").addEventListener("click", () => {
  selected.clear();
  renderProducts();
  updateCartUI();
  closeModal();
});

document.getElementById("sendWhatsapp").addEventListener("click", () => {
  if (selected.size === 0) return;
  const name = document.getElementById("clientName").value.trim();
  const comment = document.getElementById("clientComment").value.trim();

  let msg = "¡Hola! Quiero consultar los siguientes repuestos:\n\n";
  [...selected].forEach((id, i) => {
    const p = products.find(x => x.id === id);
    msg += `${i + 1}. ${p.name} - ${p.price}\n`;
  });
  if (name) msg += `\n👤 Nombre: ${name}`;
  if (comment) msg += `\n💬 Comentarios: ${comment}`;
  msg += "\n\n¿Tienen disponibilidad y envío? ¡Gracias!";

  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank", "noopener,noreferrer");
});

function openGeneralWhatsapp() {
  const msg = "¡Hola! Quisiera hacer una consulta sobre repuestos.";
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

document.getElementById("whatsappFloat").addEventListener("click", () => {
  if (selected.size === 0) {
    openGeneralWhatsapp();
  } else {
    openModal();
  }
});

// Init
renderProducts();
updateCartUI();
