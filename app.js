"use strict";

function parsePayment(value) {
  let payment;
  try {
    payment = new URL(value.trim());
  } catch {
    throw new Error("Enter decoded UPI payment text beginning with upi://pay?.");
  }
  if (payment.protocol !== "upi:" || payment.host !== "pay" ||
      payment.username || payment.password || !["", "/"].includes(payment.pathname)) {
    throw new Error("This tool reads standard upi://pay payment codes.");
  }

  const address = payment.searchParams.get("pa")?.trim();
  if (!address || !/^[^@\s]+@[^@\s]+$/.test(address)) {
    throw new Error("The payment code has no usable UPI address.");
  }

  return {
    "UPI address encoded in QR": address,
    "Payee label (unverified)": payment.searchParams.get("pn"),
    "Requested amount (not proof of payment)": [
      payment.searchParams.get("am"),
      payment.searchParams.get("cu"),
    ].filter(Boolean).join(" "),
    "Payment note encoded in QR": payment.searchParams.get("tn"),
  };
}

const formatFields = (fields) => Object.entries(fields)
  .filter(([, value]) => value)
  .map(([label, value]) => label + ": " + value.replace(/[\r\n\t]/g, " "))
  .join("\n");

if (typeof module !== "undefined") module.exports = { parsePayment, formatFields };

if (typeof document !== "undefined") {
  const get = (id) => document.getElementById(id);
  const fields = {
    "Amount paid (INR), user supplied": "amount",
    "Transaction reference / UTR": "reference",
    "Payment date": "date",
    "Complaint reference": "complaint",
    "Notes": "notes",
  };

  let payment = null;
  let scanVersion = 0;
  const detector = "BarcodeDetector" in window
    ? new BarcodeDetector({ formats: ["qr_code"] })
    : null;

  if (!detector) {
    get("image").disabled = true;
    get("support").textContent = "Image scanning is unavailable in this browser. Paste decoded UPI payment text or try a browser with BarcodeDetector support.";
  }

  function showPayment(value) {
    payment = null;
    get("details").hidden = true;
    get("details").textContent = "";
    try {
      payment = parsePayment(value);
      get("details").textContent = formatFields(payment);
      get("details").hidden = false;
      get("status").textContent = "Payment details decoded.";
    } catch (error) {
      get("status").textContent = error.message;
    }
  }

  get("payload").addEventListener("input", () => {
    ++scanVersion;
    payment = null;
    get("details").hidden = true;
    get("details").textContent = "";
    get("status").textContent = "";
  });
  get("parse").onclick = () => {
    ++scanVersion;
    showPayment(get("payload").value);
  };
  get("demo").onclick = () => {
    ++scanVersion;
    get("image").value = "";
    get("payload").value = "upi://pay?pa=demo%40fictional-example&pn=Fictional%20Example&am=100&cu=INR";
    showPayment(get("payload").value);
    get("status").textContent = "Fictional example loaded. Do not use it to make a payment.";
  };

  get("image").onchange = async () => {
    const version = ++scanVersion;
    const file = get("image").files[0];
    if (!file || !detector) return;
    payment = null;
    get("payload").value = "";
    get("details").hidden = true;
    get("details").textContent = "";
    get("status").textContent = "Reading image…";
    let bitmap;
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error("Choose an image under 15 MB.");
      bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      const payments = codes.filter(({ rawValue }) => /^upi:\/\/pay(?:[/?]|$)/i.test(rawValue));
      if (payments.length !== 1) {
        throw new Error("Choose a clear image containing exactly one standard UPI payment QR.");
      }
      if (version !== scanVersion) return;
      get("payload").value = payments[0].rawValue;
      showPayment(get("payload").value);
    } catch (error) {
      if (version === scanVersion) get("status").textContent = error.message || "Could not read the QR image.";
    } finally {
      bitmap?.close();
      if (version === scanVersion) get("image").value = "";
    }
  };

  get("export").onclick = () => {
    const evidence = Object.fromEntries(
      Object.entries(fields).map(([label, id]) => [label, get(id).value.trim()])
    );
    const transaction = formatFields(evidence);
    if (!payment && !transaction) {
      get("report-status").textContent = "Read a payment code or add transaction evidence first.";
      return;
    }
    const report = [
      "UPI PAYMENT EVIDENCE",
      "Payment QR details (unverified)",
      payment ? formatFields(payment) : "No QR details entered.",
      "Transaction details (provided by reporter)",
      transaction || "No transaction details entered.",
      "A QR label does not establish identity or verify a completed payment.",
    ].join("\n\n");
    const url = URL.createObjectURL(new Blob([report], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "upi-payment-evidence.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    get("report-status").textContent = "Text report generated.";
  };

  get("clear").onclick = () => {
    ++scanVersion;
    payment = null;
    for (const id of ["image", "payload", ...Object.values(fields)]) get(id).value = "";
    get("details").hidden = true;
    for (const id of ["details", "status", "report-status"]) get(id).textContent = "";
  };
}
