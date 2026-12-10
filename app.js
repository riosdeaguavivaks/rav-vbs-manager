const config = window.RAV_VBS;
const byId = (id) => document.getElementById(id);
const form = byId("registration");
const submit = byId("submit");
const status = byId("status");
const receipt = byId("receipt");
const preview = !config.supabaseUrl || !config.publishableKey;
const waiverVersion = "rav-vbs-2027-v1";
const signaturePads = new Map();
let pendingRegistration;

function field(parent, name, caption, { type = "text", options, required = true, ...attributes } = {}) {
  const label = document.createElement("label");
  label.textContent = caption;
  const input = document.createElement(options ? "select" : "input");
  input.name = name;
  input.required = required;
  if (options) {
    input.add(new Option("Selecciona · Select", ""));
    for (const [value, text] of options) input.add(new Option(text, value));
  } else {
    input.type = type;
    if (type === "text") input.maxLength = 150;
  }
  for (const [key, value] of Object.entries(attributes)) input.setAttribute(key, value);
  label.append(input);
  parent.append(label);
  return { label, input };
}

function choice(parent, name, title, options = [["yes", "Sí / Yes"], ["no", "No"]]) {
  const group = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = title;
  group.append(legend);
  for (const [value, caption] of options) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    input.required = true;
    label.append(input, " " + caption);
    group.append(label);
  }
  parent.append(group);
  return group;
}

const child = byId("child");
field(child, "childName", "Nombre completo / Full name");
const { input: birthDate } = field(child, "birthDate", "Fecha de nacimiento / Date of birth", { type: "date" });
field(child, "age", "Edad / Age", { type: "number", min: 0, max: 17 });
field(child, "gender", "Sexo / Gender", { options: [["male", "Masculino / Male"], ["female", "Femenino / Female"]] });
field(child, "address", "Dirección, ciudad, estado y código postal / Address, city, state and ZIP", { maxlength: 300 });
field(child, "shirt", "Talla de camisa / T-shirt size", { options: ["XS", "S", "M", "L", "XL"].map((size) => [size, size]) });

const medical = [
  ["allergies", "¿Tiene alguna alergia? / Does your child have any allergies?"],
  ["medications", "¿Toma medicamentos actualmente? / Is your child currently taking any medications?"],
  ["medicalCondition", "¿Tiene alguna condición médica que debamos conocer? / Is there a medical condition we should know about?"]
];
for (const [name, caption] of medical) {
  const group = choice(byId("medical"), name, caption);
  const { label, input } = field(group, name + "Detail", "Especifique / Please specify", { required: false, maxlength: 500 });
  label.className = "detail";
  label.hidden = true;
  input.disabled = true;
  group.addEventListener("change", () => {
    const active = form.elements[name].value === "yes";
    label.hidden = !active;
    input.disabled = !active;
    input.required = active;
    if (!active) input.value = "";
  });
}

const guardian = byId("guardian");
const { input: guardianName } = field(guardian, "guardianName", "Nombre completo / Full name");
field(guardian, "relationship", "Relación con el niño / Relationship to child");
field(guardian, "guardianPhone", "Teléfono principal / Primary phone", { type: "tel", maxlength: 35 });
field(byId("emergency"), "emergencyName", "Nombre / Name");
field(byId("emergency"), "emergencyPhone", "Teléfono / Phone", { type: "tel", maxlength: 35 });

function localDate() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

birthDate.max = localDate();

function signature(parent, name, includeDate = true) {
  const grid = document.createElement("div");
  grid.className = "grid";
  parent.append(grid);
  field(grid, name + "Signature", "Nombre del firmante / Signer full name");
  signaturePads.set(name + "SignatureImage", window.createVbsSignaturePad(parent));
  if (includeDate) {
    const { input } = field(grid, name + "Date", "Fecha / Date", { type: "date" });
    input.defaultValue = localDate();
  }
}

choice(byId("medicalConsent"), "medicalConsent", "Autorización médica / Medical authorization");
signature(byId("medicalConsent"), "medical");
signature(byId("waiver"), "waiver", false);
choice(byId("photo"), "photoConsent", "Permiso de foto y video / Photo and video permission", [
  ["yes", "Sí autorizo / Yes, I authorize"], ["no", "No autorizo / No, I do not authorize"]
]);
field(byId("photo"), "photoGuardian", "Nombre del padre o tutor / Parent or guardian name");
signature(byId("photo"), "photo");
guardianName.addEventListener("input", () => {
  byId("waiverName").textContent = guardianName.value.trim() || "________________";
});

if (preview) {
  byId("mode").textContent = "Vista de prueba. Usa datos ficticios. Las inscripciones de prueba no se guardan. / Demo. Use sample data. Demo registrations are not saved.";
  byId("mode").hidden = false;
  submit.textContent = "Probar registro y gafete · Preview registration and badge";
}

function renderQR(value) {
  const qr = new window.RavQRCode(-1, 0);
  qr.addData(value);
  qr.make();
  const canvas = byId("code");
  const modules = qr.getModuleCount();
  const scale = 8;
  const margin = 4;
  canvas.width = canvas.height = (modules + 2 * margin) * scale;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (qr.isDark(row, col)) context.fillRect((col + margin) * scale, (row + margin) * scale, scale, scale);
    }
  }
}

function showBadge(id, data) {
  const special = medical.some(([name]) => data[name] === "yes");
  const age = Number(data.age);
  const group = config.ageGroups.find(({ min, max }) => age >= min && age <= max);
  byId("badgeName").textContent = data.childName;
  byId("badgeAge").textContent = age + " años / yrs";
  byId("badgeGroup").textContent = group?.label || "Grupo por asignar";
  byId("badgeCare").textContent = special ? "CUIDADO ESPECIAL" : "VBS 2027";
  byId("badgeCare").classList.toggle("special", special);
  byId("badgeId").textContent = (preview ? "DEMO-" : "VBS-") + id.slice(0, 8).toUpperCase();
  renderQR((preview ? "VBS-DEMO:" : "RAV-VBS-2027:") + id);
  byId("receiptTitle").textContent = preview ? "Gafete de prueba / Sample badge" : "Registro recibido / Registration received";
  form.hidden = true;
  receipt.hidden = false;
  const name = byId("badgeName");
  for (let size = 7; size >= 2.2; size -= .2) {
    name.style.fontSize = size + "cqw";
    const available = name.parentElement.clientHeight - byId("badgeAge").offsetHeight - byId("badgeGroup").offsetHeight;
    if (name.offsetHeight <= available * .87) break;
  }
  receipt.focus();
}

async function saveRegistration(id, data) {
  const endpoint = new URL("/rest/v1/rpc/register_vbs_2027", config.supabaseUrl);
  if (endpoint.protocol !== "https:") throw new Error("HTTPS required");
  const result = await fetch(endpoint, {
    method: "POST",
    headers: { apikey: config.publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({ registration_id: id, registration_data: data }),
    signal: AbortSignal.timeout(15000)
  });
  if (!result.ok || await result.json() !== id) throw new Error("Registration failed");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  const incomplete = Object.entries(data).find(([, value]) => value === "");
  if (incomplete) {
    status.textContent = "Completa todos los campos obligatorios. / Complete all required fields.";
    form.elements[incomplete[0]].focus();
    return;
  }
  for (const [key, pad] of signaturePads) {
    if (!pad.hasSignature()) {
      pad.focus();
      return;
    }
    data[key] = pad.image();
  }
  data.waiverVersion = waiverVersion;
  const serialized = JSON.stringify(data);
  try {
    if (!pendingRegistration || pendingRegistration.serialized !== serialized) {
      pendingRegistration = { id: crypto.randomUUID(), serialized };
    }
    const { id } = pendingRegistration;
    submit.disabled = true;
    status.textContent = "Procesando… / Processing…";
    if (!preview) await saveRegistration(id, data);
    status.textContent = "";
    showBadge(id, data);
  } catch {
    status.textContent = "No se pudo confirmar el registro. Intenta de nuevo. / The registration could not be confirmed. Try again.";
  } finally {
    submit.disabled = false;
  }
});

byId("printBadge").addEventListener("click", () => {
  document.body.classList.add("print-badge");
  window.print();
});
window.addEventListener("afterprint", () => document.body.classList.remove("print-badge"));

byId("again").addEventListener("click", () => {
  form.reset();
  for (const pad of signaturePads.values()) pad.clear();
  for (const [name] of medical) form.elements[name][0].closest("fieldset").dispatchEvent(new Event("change"));
  guardianName.dispatchEvent(new Event("input"));
  pendingRegistration = undefined;
  receipt.hidden = true;
  form.hidden = false;
  form.elements.childName.focus();
});
