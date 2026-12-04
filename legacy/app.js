(() => {
  const S = window.SITE;
  const inr = n => "₹" + Math.round(n).toLocaleString("en-IN");
  const short = n => n >= 1e7 ? "₹" + n / 1e7 + " Cr" : n >= 1e5 ? "₹" + n / 1e5 + " L" : inr(n);

  const derived = {
    amountRange: `${short(S.minAmount)} – ${short(S.maxAmount)}`,
    rateRange: `${S.minRate}% – ${S.maxRate}%`,
    tenureRange: `${S.minTenure} – ${S.maxTenure} months`
  };

  // Fill text from config
  document.querySelectorAll("[data-k]").forEach(el => {
    const v = S[el.dataset.k] ?? derived[el.dataset.k];
    if (v == null) return;
    el.textContent = v;
    if (el.dataset.href) el.href = `${el.dataset.href}:${String(v).replace(/\s/g, "")}`;
  });
  document.title = `Personal Loan | ${S.brand}`;
  document.getElementById("yr").textContent = new Date().getFullYear();
  document.getElementById("wa").href = `https://wa.me/${S.whatsapp}`;
  document.getElementById("lenders").innerHTML = S.lenders
    .map(l => `<div class="lender"><b>${l.name}</b><span>RBI Reg.: ${l.rbi}</span></div>`).join("");

  // EMI calculator (standard reducing-balance formula)
  const rA = document.getElementById("rA"), rR = document.getElementById("rR"), rT = document.getElementById("rT");
  Object.assign(rA, { min: S.minAmount, max: S.maxAmount, value: 300000 });
  Object.assign(rR, { min: S.minRate, max: S.maxRate, value: 14 });
  Object.assign(rT, { min: S.minTenure, max: S.maxTenure, value: 24 });
  const calc = () => {
    const P = +rA.value, r = +rR.value / 1200, n = +rT.value;
    const emi = P * r * (1 + r) ** n / ((1 + r) ** n - 1);
    document.getElementById("vA").textContent = inr(P);
    document.getElementById("vR").textContent = rR.value + "%";
    document.getElementById("vT").textContent = n + " months";
    document.getElementById("emiOut").textContent = inr(emi);
    document.getElementById("intOut").textContent = inr(emi * n - P);
    document.getElementById("totOut").textContent = inr(emi * n);
  };
  [rA, rR, rT].forEach(x => x.addEventListener("input", calc));
  calc();

  // Lead form
  const form = document.getElementById("apply"), err = document.getElementById("err");
  form.phone.addEventListener("input", e => e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10));
  form.amount.addEventListener("input", e => {
    const d = e.target.value.replace(/\D/g, "");
    e.target.value = d ? (+d).toLocaleString("en-IN") : "";
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    err.textContent = "";
    const f = Object.fromEntries(new FormData(form));
    if (f.name.trim().length < 3) return err.textContent = "Please enter your full name.";
    if (!/^[6-9]\d{9}$/.test(f.phone)) return err.textContent = "Please enter a valid 10-digit mobile number.";
    if (!f.city.trim() || !f.income || !f.employment || !f.amount) return err.textContent = "Please fill all fields.";
    if (!f.consent) return err.textContent = "Please accept the consent to continue.";

    const lead = { ...f, amount: f.amount.replace(/\D/g, ""), consent: true, page: location.href, at: new Date().toISOString() };
    const btn = form.querySelector("button");
    btn.disabled = true; btn.textContent = "Submitting…";
    try {
      if (S.leadEndpoint) {
        await fetch(S.leadEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lead) });
      } else {
        const msg = `New loan enquiry\nName: ${lead.name}\nMobile: ${lead.phone}\nCity: ${lead.city}\nIncome: ${lead.income}\nEmployment: ${lead.employment}\nAmount: ₹${(+lead.amount).toLocaleString("en-IN")}`;
        window.open(`https://wa.me/${S.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank");
      }
      document.getElementById("dName").textContent = lead.name.split(" ")[0];
      document.getElementById("dPhone").textContent = "+91 " + lead.phone;
      document.getElementById("done").hidden = false;
      form.reset();
    } catch {
      err.textContent = "Could not submit. Please try again or WhatsApp us.";
    } finally {
      btn.disabled = false; btn.textContent = "Check Eligibility →";
    }
  });
})();
