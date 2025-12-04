// script.js - client side helpers
const API = '';

/* --- Fetch and render pets on home (online.html) --- */
async function loadPets() {
  const wrap = document.getElementById('petGrid');
  if (!wrap) return;
  const res = await fetch('/api/pets');
  const pets = await res.json();
  wrap.innerHTML = '';
  pets.forEach(p => {
    const el = document.createElement('div');
    el.className = 'pet-card';
    el.innerHTML = `
      <img class="pet-img" src="${p.image}" alt="${p.name}">
      <div class="pet-body">
        <div class="pet-name">${p.name}</div>
        <div class="pet-info">${p.age} • ${p.type}</div>
        <div class="pet-tags">${p.tags.join(' · ')}</div>
        <a class="btn-small" href="pet.html?id=${p.id}">View Details</a>
      </div>
    `;
    wrap.appendChild(el);
  });
}

/* --- Pet detail page logic (pet.html) --- */
async function loadPetDetail() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) return;
  const res = await fetch('/api/pets/' + id);
  if (!res.ok) {
    document.getElementById('petContent').innerText = 'Pet not found';
    return;
  }
  const p = await res.json();
  document.getElementById('petImage').src = p.image;
  document.getElementById('petName').innerText = p.name;
  document.getElementById('petMeta').innerText = `${p.age} • ${p.type}`;
  document.getElementById('petDesc').innerText = p.description;
  document.getElementById('adoptForm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = {
      petId: id,
      fullname: form.fullname.value,
      email: form.email.value,
      phone: form.phone.value,
      reason: form.reason.value,
      userId: localStorage.getItem('userId') || null
    };
    const r = await fetch('/api/adopt', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) });
    const j = await r.json();
    alert(j.message || 'Submitted');
    form.reset();
  };
}

/* --- Signup / Login --- */
async function signupHandler(e) {
  e.preventDefault();
  const f = e.target;
  const body = { name: f.name.value, email: f.email.value, password: f.password.value };
  const r = await fetch('/api/auth/signup', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  const j = await r.json();
  if (r.ok) {
    localStorage.setItem('token', j.token);
    localStorage.setItem('userId', j.user.id);
    alert('Signup success');
    location.href = '/online.html';
  } else alert(j.message || 'Error');
}

async function loginHandler(e) {
  e.preventDefault();
  const f = e.target;
  const body = { email: f.email.value, password: f.password.value };
  const r = await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  const j = await r.json();
  if (r.ok) {
    localStorage.setItem('token', j.token);
    localStorage.setItem('userId', j.user.id);
    alert('Login success');
    location.href = '/online.html';
  } else alert(j.message || 'Invalid');
}

/* --- Donate --- */
async function donateHandler(e) {
  e.preventDefault();
  const f = e.target;
  const body = { name: f.name.value, amount: f.amount.value, txnRef: f.txn.value || null };
  const r = await fetch('/api/donate', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
  const j = await r.json();
  if (r.ok) {
    alert(j.message || 'Thanks');
    // show success popup if exists
    const modal = document.getElementById('donationModal');
    if (modal) modal.style.display = 'flex';
    f.reset();
  } else alert(j.message || 'Error');
}

/* --- Copy UPI --- */
function setupCopyUpi() {
  const btn = document.getElementById('copyUpiBtn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const upi = 'pawnest@oksbi';
    navigator.clipboard.writeText(upi).then(()=> alert('UPI copied: '+upi));
  });
}

/* --- Admin: fetch adoptions --- */
async function loadAdoptions() {
  const out = document.getElementById('adminList');
  if (!out) return;
  const token = localStorage.getItem('token');
  if (!token) { out.innerText = 'Login as admin (or any user) and paste token in localStorage.'; return; }
  const r = await fetch('/api/adoptions', { headers:{ Authorization: 'Bearer ' + token }});
  if (!r.ok) {
    out.innerText = 'Failed to load (token maybe invalid).';
    return;
  }
  const arr = await r.json();
  if (!arr.length) out.innerText = 'No adoptions yet.';
  else {
    out.innerHTML = '<ul>' + arr.map(a=>`<li>${a.fullname} applied for ${a.petId} (${new Date(a.createdAt).toLocaleString()})</li>`).join('') + '</ul>';
  }
}

/* --- init on pages --- */
document.addEventListener('DOMContentLoaded', () => {
  loadPets();
  loadPetDetail();
  setupCopyUpi();
  // attach forms if present
  const signup = document.getElementById('signupForm');
  if (signup) signup.addEventListener('submit', signupHandler);
  const login = document.getElementById('loginForm');
  if (login) login.addEventListener('submit', loginHandler);
  const donate = document.getElementById('donateForm');
  if (donate) donate.addEventListener('submit', donateHandler);
  loadAdoptions();
});
