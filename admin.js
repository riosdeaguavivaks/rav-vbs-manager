const byId = (id) => document.getElementById(id);
const login = byId("login");
const loginEmail = byId("login-email");
const loginPassword = byId("login-password");
const loginSubmit = byId("login-submit");
const search = byId("search");
const status = byId("status");
const config = window.RAV_VBS;
const signaturePattern = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
const dateTime = new Intl.DateTimeFormat("es-US", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Chicago"
});
let token;
let expiration;
let page = 0;
let requestNumber = 0;

function element(tag, text) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
}

async function call(path, body) {
  const endpoint = new URL(path, config.supabaseUrl);
  if (endpoint.protocol !== "https:") throw new Error("HTTPS required");
  const headers = { apikey: config.publishableKey, "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Object.assign(new Error("Request failed"), { status: response.status });
  return response.status === 204 ? null : response.json();
}

function closeDetail() {
  byId("detail").hidden = true;
  byId("record").replaceChildren();
}

function resetSession(message = "") {
  token = null;
  requestNumber++;
  clearTimeout(expiration);
  login.reset();
  search.reset();
  login.hidden = false;
  byId("panel").hidden = true;
  byId("results").replaceChildren();
  closeDetail();
  status.textContent = message;
}

function showFailure(error) {
  if (error.status === 401 || error.status === 403) {
    resetSession("La sesión venció o esta cuenta no tiene acceso al panel.");
  } else {
    status.textContent = "No se pudo cargar el registro. Intenta de nuevo.";
  }
}

async function listPage(index) {
  const request = ++requestNumber;
  const results = byId("results");
  const query = search.elements.name.value.trim();
  status.textContent = "Buscando…";
  try {
    const entries = await call("/rest/v1/rpc/vbs_admin_list", { query_text: query, page_index: index });
    if (request !== requestNumber) return false;
    page = index;
    closeDetail();
    const list = element("ul");
    for (const entry of entries.slice(0, 25)) {
      const item = element("li");
      const button = element("button");
      button.type = "button";
      button.append(element("strong", entry.child_name || "Registro sin nombre"),
        element("span", [entry.age ? entry.age + " años" : "", formatTime(entry.submitted_at)].filter(Boolean).join(" · ")));
      button.addEventListener("click", () => openRecord(entry.id));
      item.append(button);
      list.append(item);
    }
    results.replaceChildren(entries.length ? list : element("p", "No se encontraron inscripciones."));
    byId("prev").disabled = page === 0;
    byId("next").disabled = entries.length < 26;
    byId("page").textContent = "Página " + (page + 1);
    status.textContent = "";
    return true;
  } catch (error) {
    if (request === requestNumber) showFailure(error);
    return false;
  }
}

login.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginSubmit.disabled = true;
  try {
    if (!config?.supabaseUrl || !config.publishableKey) {
      status.textContent = "Falta la configuración de Supabase en config.js.";
      return;
    }
    status.textContent = "Verificando acceso…";
    const session = await call("/auth/v1/token?grant_type=password", {
      email: loginEmail.value.trim(),
      password: loginPassword.value
    });
    token = session.access_token;
    expiration = setTimeout(() => resetSession("Vuelve a iniciar sesión."), Math.max(0, session.expires_in - 10) * 1000);
    if (await listPage(0)) {
      login.hidden = true;
      byId("panel").hidden = false;
      search.elements.name.focus();
    } else if (token) {
      resetSession("No se pudo abrir el panel. Intenta de nuevo.");
    }
  } catch {
    resetSession("No se pudo iniciar sesión. Revisa el correo y la contraseña.");
  } finally {
    loginPassword.value = "";
    loginSubmit.disabled = false;
  }
});

search.addEventListener("submit", (event) => {
  event.preventDefault();
  listPage(0);
});
byId("prev").addEventListener("click", () => listPage(Math.max(0, page - 1)));
byId("next").addEventListener("click", () => listPage(page + 1));

byId("logout").addEventListener("click", () => {
  const end = call("/auth/v1/logout?scope=local", {});
  resetSession("Sesión cerrada.");
  end.catch(() => {});
});
window.addEventListener("pagehide", () => resetSession());
byId("closeDetail").addEventListener("click", closeDetail);
byId("print").addEventListener("click", () => window.print());

function formatTime(value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.valueOf()) ? dateTime.format(date) : "";
}

function display(value) {
  return ({ yes: "Sí", no: "No", male: "Masculino", female: "Femenino" })[value] ?? (value || "—");
}

function addSection(record, title, rows, paragraphs = [], imageValue) {
  const section = element("section");
  section.append(element("h3", title));
  for (const paragraph of paragraphs) section.append(element("p", paragraph));
  const fields = element("dl");
  for (const [label, value] of rows) {
    const field = element("div");
    field.append(element("dt", label), element("dd", display(value)));
    fields.append(field);
  }
  section.append(fields);
  if (imageValue === null) {
    section.append(element("p", "Este registro conserva el nombre escrito del firmante."));
  } else if (imageValue) {
    const image = element("img");
    image.className = "signature";
    image.alt = "Firma manuscrita";
    image.src = imageValue;
    section.append(image);
  }
  record.append(section);
}

function signatureImage(value) {
  return typeof value === "string" && value.length <= 50000 && signaturePattern.test(value) ? value : null;
}

function showRecord(entry) {
  const r = entry.registration_data;
  const record = byId("record");
  record.replaceChildren(element("h2", r.childName || "Registro de VBS 2027"),
    element("p", [formatTime(entry.submitted_at), entry.id].join(" · ")));
  const version = r.waiverVersion === "rav-vbs-2027-v1";
  addSection(record, "Registro del niño", [
    ["Nombre completo", r.childName], ["Fecha de nacimiento", r.birthDate], ["Edad", r.age],
    ["Sexo", r.gender], ["Dirección", r.address], ["Talla de camisa", r.shirt]
  ]);
  addSection(record, "Información médica", [
    ["¿Alergias?", r.allergies], ["Detalle de alergias", r.allergiesDetail],
    ["¿Toma medicamentos?", r.medications], ["Detalle de medicamentos", r.medicationsDetail],
    ["¿Condición médica?", r.medicalCondition], ["Detalle de condición médica", r.medicalConditionDetail]
  ]);
  addSection(record, "Padre, madre o tutor", [
    ["Nombre", r.guardianName], ["Relación con el niño", r.relationship], ["Teléfono principal", r.guardianPhone],
    ["Contacto de emergencia", r.emergencyName], ["Teléfono de emergencia", r.emergencyPhone]
  ]);
  addSection(record, "Autorización médica de emergencia", [
    ["Autoriza", r.medicalConsent], ["Nombre firmado", r.medicalSignature], ["Fecha", r.medicalDate]
  ], version ? [
    "En caso de emergencia y si no se puede localizar a los padres o tutores, autorizo al personal responsable a obtener atención médica para mi hijo(a).",
    "In the event of an emergency and if parents or guardians cannot be reached, I authorize the responsible staff to obtain medical treatment for my child."
  ] : [], signatureImage(r.medicalSignatureImage));
  addSection(record, "Deslinde de responsabilidad / Liability waiver", [
    ["Versión", r.waiverVersion], ["Nombre firmado", r.waiverSignature]
  ], version ? [
    "Yo, " + (r.guardianName || "________________") + ", autorizo la participación del menor en las actividades de la iglesia.",
    "I authorize the child's participation in church activities.",
    "Libero de responsabilidad a la iglesia, pastores, líderes y/o voluntarios por accidentes o pérdidas.",
    "I release the church, pastors, leaders, and volunteers from liability except in cases of gross negligence."
  ] : ["El texto de esta versión no está disponible en el panel."], signatureImage(r.waiverSignatureImage));
  addSection(record, "Autorización de fotografía y video", [
    ["Autoriza", r.photoConsent], ["Padre o tutor", r.photoGuardian],
    ["Nombre firmado", r.photoSignature], ["Fecha", r.photoDate]
  ], version ? [
    "Autorizo a la iglesia a utilizar fotografías o videos de mi hijo(a) para fines ministeriales y promocionales.",
    "I authorize the church to use photographs or videos of my child for ministry and promotional purposes."
  ] : [], signatureImage(r.photoSignatureImage));
  byId("detail").hidden = false;
  byId("detail").focus();
}

async function openRecord(id) {
  const request = ++requestNumber;
  closeDetail();
  status.textContent = "Abriendo formulario…";
  try {
    const entries = await call("/rest/v1/rpc/vbs_admin_detail", { record_id: id });
    if (request !== requestNumber) return;
    if (!entries.length) {
      status.textContent = "No se encontró el formulario.";
      return;
    }
    showRecord(entries[0]);
    status.textContent = "";
  } catch (error) {
    if (request === requestNumber) showFailure(error);
  }
}

if (config?.supabaseUrl && config.publishableKey) {
  loginEmail.disabled = false;
  loginPassword.disabled = false;
  loginSubmit.disabled = false;
  status.textContent = "";
} else {
  status.textContent = "Falta config.js o la conexión a Supabase. Abre admin.html desde la carpeta extraída.";
}
