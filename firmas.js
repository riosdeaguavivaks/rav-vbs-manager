window.createVbsSignaturePad = function (parent) {
  const wrapper = document.createElement("div");
  wrapper.className = "firma-pad";
  const heading = document.createElement("p");
  heading.textContent = "Firma aquí / Sign here";
  const canvas = document.createElement("canvas");
  canvas.width = 520;
  canvas.height = 176;
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Área de firma / Signature area");
  const clearButton = document.createElement("button");
  clearButton.type = "button";
  clearButton.textContent = "Borrar firma / Clear signature";
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  wrapper.append(heading, canvas, clearButton, message);
  parent.append(wrapper);

  const pen = canvas.getContext("2d", { alpha: false });
  let pointer = null;
  let lastPoint;
  let signed = false;

  function clear() {
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.strokeStyle = "#172942";
    pen.lineWidth = 2.5;
    pen.lineCap = pen.lineJoin = "round";
    message.textContent = "";
    signed = false;
    pointer = null;
  }
  clear();

  function position(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * canvas.width / bounds.width,
      y: (event.clientY - bounds.top) * canvas.height / bounds.height
    };
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    lastPoint = position(event);
    canvas.setPointerCapture(pointer);
    event.preventDefault();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointer !== event.pointerId) return;
    const point = position(event);
    if (Math.hypot(lastPoint.x - point.x, lastPoint.y - point.y) < 1) return;
    pen.beginPath();
    pen.moveTo(lastPoint.x, lastPoint.y);
    pen.lineTo(point.x, point.y);
    pen.stroke();
    lastPoint = point;
    signed = true;
    message.textContent = "";
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, (event) => {
      if (pointer === event.pointerId) pointer = null;
    });
  }
  clearButton.addEventListener("click", clear);

  return {
    clear,
    hasSignature: () => signed,
    image: () => canvas.toDataURL("image/jpeg", 0.66),
    focus() {
      message.textContent = "Falta dibujar la firma. / Please draw your signature.";
      canvas.focus();
    }
  };
};
