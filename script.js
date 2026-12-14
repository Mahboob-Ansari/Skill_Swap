/* ==========================================================
   SKILLSWAP — Peer Skill Exchange & Time-Credit Platform
   Demo build: localStorage persistence, no sign-in required.
   ========================================================== */

'use strict';

const STORAGE_KEYS = {
  users: 'skillswap_v3_users',
  offers: 'skillswap_v3_offers',
  bookings: 'skillswap_v3_bookings',
  member: 'skillswap_v3_member',
  theme: 'skillswap_v3_theme'
};

const STARTING_CREDITS = 10;
const MAX_ACTIVE_BOOKINGS = 3;
const MAX_SLOT_FIELDS = 6;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const DEMO_MEMBERS = {
  alex:  { id: 'alex',  name: 'Alex Johnson',   initials: 'AJ', balance: STARTING_CREDITS, ledger: [] },
  sarah: { id: 'sarah', name: 'Sarah Williams', initials: 'SW', balance: STARTING_CREDITS, ledger: [] },
  david: { id: 'david', name: 'David Smith',    initials: 'DS', balance: STARTING_CREDITS, ledger: [] },
  emma:  { id: 'emma',  name: 'Emma Brown',     initials: 'EB', balance: STARTING_CREDITS, ledger: [] }
};

const SEED_OFFER_DETAILS = [
  { id: 'offer-python', title: 'Python Programming', mentorId: 'sarah', category: 'Technology', level: 'Beginner', duration: 60, cost: 3, rating: 4.9, ratingCount: 24, poster: '⌘', posterTitle: 'THINK IN CODE', posterSub: 'BUILD YOUR FIRST PROGRAM' },
  { id: 'offer-uiux', title: 'UI/UX Design', mentorId: 'david', category: 'Design', level: 'Intermediate', duration: 60, cost: 4, rating: 4.8, ratingCount: 18, poster: '✳', posterTitle: 'DESIGN BETTER', posterSub: 'IDEAS INTO EXPERIENCES' },
  { id: 'offer-english', title: 'English Speaking', mentorId: 'emma', category: 'Languages', level: 'Beginner', duration: 30, cost: 2, rating: 4.7, ratingCount: 31, poster: 'Aa', posterTitle: 'SPEAK WITH EASE', posterSub: 'CONFIDENCE STARTS HERE' },
  { id: 'offer-web', title: 'Web Development', mentorId: 'alex', category: 'Technology', level: 'Advanced', duration: 60, cost: 5, rating: 4.9, ratingCount: 20, poster: '</>', posterTitle: 'MAKE THE WEB', posterSub: 'CREATE SOMETHING REAL' },
  { id: 'offer-graphic', title: 'Graphic Design', mentorId: 'sarah', category: 'Design', level: 'Beginner', duration: 60, cost: 3, rating: 4.8, ratingCount: 16, poster: '◩', posterTitle: 'MAKE IT VISUAL', posterSub: 'COLOUR · TYPE · STORY' },
  { id: 'offer-math', title: 'Mathematics', mentorId: 'david', category: 'Academics', level: 'Intermediate', duration: 30, cost: 2, rating: 4.6, ratingCount: 22, poster: '∑', posterTitle: 'SOLVE THE WHY', posterSub: 'MAKE NUMBERS CLICK' },
  { id: 'offer-guitar', title: 'Guitar Lessons', mentorId: 'emma', category: 'Music', level: 'Beginner', duration: 30, cost: 2, rating: 4.8, ratingCount: 27, poster: '♫', posterTitle: 'FIND YOUR RHYTHM', posterSub: 'YOUR FIRST CHORDS' },
  { id: 'offer-marketing', title: 'Digital Marketing', mentorId: 'alex', category: 'Business', level: 'Advanced', duration: 60, cost: 4, rating: 4.7, ratingCount: 14, poster: '↗', posterTitle: 'GROW AN IDEA', posterSub: 'REACH THE RIGHT PEOPLE' },
  { id: 'offer-excel', title: 'Excel Masterclass', mentorId: 'sarah', category: 'Technology', level: 'Beginner', duration: 30, cost: 1, rating: 4.6, ratingCount: 19, poster: '▦', posterTitle: 'DATA MADE SIMPLE', posterSub: 'WORK SMARTER' },
  { id: 'offer-french', title: 'French Language', mentorId: 'david', category: 'Languages', level: 'Intermediate', duration: 30, cost: 2, rating: 4.7, ratingCount: 17, poster: 'Bonjour', posterTitle: 'SAY BONJOUR', posterSub: 'OPEN A NEW WORLD' },
  { id: 'offer-public-speaking', title: 'Public Speaking', mentorId: 'emma', category: 'Business', level: 'Intermediate', duration: 60, cost: 3, rating: 4.9, ratingCount: 21, poster: '◉', posterTitle: 'OWN THE ROOM', posterSub: 'SPEAK · CONNECT · LEAD' },
  { id: 'offer-physics', title: 'Physics Concepts', mentorId: 'alex', category: 'Academics', level: 'Advanced', duration: 60, cost: 4, rating: 4.8, ratingCount: 15, poster: '⚛', posterTitle: 'QUESTION REALITY', posterSub: 'UNDERSTAND THE UNIVERSE' }
];

let users;
let offers;
let bookings;
let currentMemberId;
let selectedOfferId = null;
let selectedSlotId = null;
let currentSessionFilter = 'all';
let toastTimeout = null;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? clone(fallback) : JSON.parse(raw);
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return clone(fallback);
  }
}

function reconcileBalances() {
  Object.values(users).forEach(member => {
    const ledgerTotal = (member.ledger || []).reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
    member.balance = STARTING_CREDITS + ledgerTotal;
  });
}

function saveData() {
  reconcileBalances();
  try {
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
    localStorage.setItem(STORAGE_KEYS.offers, JSON.stringify(offers));
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
    localStorage.setItem(STORAGE_KEYS.member, JSON.stringify(currentMemberId));
  } catch (error) {
    console.error('Could not save SkillSwap data:', error);
    showToast('Your browser could not save the latest changes.', 'error');
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function getCurrentUser() {
  return users[currentMemberId];
}

function getOffer(offerId) {
  return offers.find(offer => offer.id === offerId);
}

function getMemberName(memberId) {
  return users[memberId]?.name || 'Demo member';
}

function localDateTime(date) {
  const pad = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDateTime(value) {
  return new Date(value).toLocaleString([], {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
  });
}

function formatDateParts(value) {
  const date = new Date(value);
  return {
    day: date.toLocaleDateString([], { day: '2-digit' }),
    month: date.toLocaleDateString([], { month: 'short' }).toUpperCase(),
    weekday: date.toLocaleDateString([], { weekday: 'short' }).toUpperCase()
  };
}

function categoryClass(category) {
  return ({
    Technology: 'poster-tech', Design: 'poster-design', Languages: 'poster-language',
    Music: 'poster-music', Academics: 'poster-academic', Business: 'poster-business'
  })[category] || 'poster-tech';
}

function categoryIcon(category) {
  return ({ Technology: '⌘', Design: '✳', Languages: 'Aa', Music: '♫', Academics: '∑', Business: '↗' })[category] || '✦';
}

function createSeedSlots(offerIndex) {
  const now = new Date();
  const baseDays = [1 + (offerIndex % 2), 3 + (offerIndex % 2), 5 + (offerIndex % 2)];
  const hours = [10, 14, 17];
  return baseDays.map((dayOffset, index) => {
    const date = new Date(now);
    date.setDate(date.getDate() + dayOffset);
    date.setHours(hours[(offerIndex + index) % hours.length], index === 1 ? 30 : 0, 0, 0);
    return { id: makeId('SLOT'), start: date.toISOString() };
  }).filter(slot => new Date(slot.start).getTime() <= Date.now() + SEVEN_DAYS_MS);
}

function initializeData() {
  users = readStorage(STORAGE_KEYS.users, DEMO_MEMBERS);
  bookings = readStorage(STORAGE_KEYS.bookings, []);
  currentMemberId = readStorage(STORAGE_KEYS.member, 'alex');
  if (!users || typeof users !== 'object') users = clone(DEMO_MEMBERS);
  Object.entries(DEMO_MEMBERS).forEach(([id, member]) => {
    if (!users[id]) users[id] = clone(member);
    users[id].id = id;
    users[id].name = member.name;
    users[id].initials = member.initials;
    if (!Array.isArray(users[id].ledger)) users[id].ledger = [];
    if (!Number.isFinite(users[id].balance)) users[id].balance = STARTING_CREDITS;
  });
  if (!users[currentMemberId]) currentMemberId = 'alex';

  const savedOffers = readStorage(STORAGE_KEYS.offers, null);
  if (Array.isArray(savedOffers) && savedOffers.length) {
    offers = savedOffers;
    offers.forEach(offer => {
      if (!Array.isArray(offer.slots)) offer.slots = [];
      if (!Array.isArray(offer.ratings)) offer.ratings = [];
      if (!Number.isFinite(offer.ratingCount)) offer.ratingCount = 0;
    });
  } else {
    offers = SEED_OFFER_DETAILS.map((detail, index) => {
      const mentor = DEMO_MEMBERS[detail.mentorId];
      return {
        ...clone(detail),
        mentorName: mentor.name,
        slots: createSeedSlots(index),
        ratings: []
      };
    });
  }

  bookings = Array.isArray(bookings) ? bookings : [];
  pruneExpiredUnbookedSlots();
  saveData();
}

function pruneExpiredUnbookedSlots() {
  const now = Date.now();
  offers.forEach(offer => {
    offer.slots = (offer.slots || []).filter(slot => {
      const time = new Date(slot.start).getTime();
      return Number.isFinite(time) && time > now && time <= now + SEVEN_DAYS_MS;
    });
  });
}

function showToast(message, type = 'success') {
  const toast = $('#toast');
  $('#toastMessage').textContent = message;
  $('#toastIcon').textContent = type === 'error' ? '!' : type === 'warning' ? '!' : '✓';
  $('#toastIcon').style.background = type === 'error' ? '#ffd9df' : type === 'warning' ? '#ffe7bc' : '#b9efd3';
  $('#toastIcon').style.color = type === 'error' ? '#a83d50' : type === 'warning' ? '#8b641e' : '#286c52';
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3200);
}

function showPage(pageName) {
  $$('[data-page-panel]').forEach(panel => panel.classList.toggle('active', panel.dataset.pagePanel === pageName));
  $$('.nav-link').forEach(button => button.classList.toggle('active', button.dataset.page === pageName));
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function addLedgerEntry(memberId, type, amount, description, sessionId) {
  const entry = {
    id: makeId('TX'),
    type,
    amount,
    description,
    sessionId: sessionId || '—',
    date: new Date().toISOString()
  };
  users[memberId].ledger.push(entry);
  return entry;
}

function getOpenSlots(offer) {
  const now = Date.now();
  return (offer.slots || []).filter(slot => {
    const start = new Date(slot.start).getTime();
    return Number.isFinite(start) && start > now && start <= now + SEVEN_DAYS_MS;
  }).sort((a, b) => new Date(a.start) - new Date(b.start));
}

function getActiveBookings(memberId) {
  return bookings.filter(booking => booking.learnerId === memberId && booking.status === 'Booked');
}

function renderHeader() {
  const member = getCurrentUser();
  $('#memberSelect').value = currentMemberId;
  $('#memberAvatar').textContent = member.initials || member.name.split(' ').map(part => part[0]).join('').slice(0, 2);
  $('#headerBalance').innerHTML = `${member.balance} <small>credits</small>`;
  $('#headerSkillCount').textContent = offers.length;
  $('#headerActiveCount').innerHTML = `${getActiveBookings(currentMemberId).length} <small>/ 3</small>`;
}

function renderOfferCards() {
  const query = $('#searchInput').value.trim().toLowerCase();
  const category = $('#categoryFilter').value;
  const level = $('#levelFilter').value;
  const sort = $('#sortFilter').value;

  let filtered = offers.filter(offer => {
    const titleMatch = offer.title.toLowerCase().includes(query);
    const mentorMatch = (offer.mentorName || '').toLowerCase().includes(query);
    return (!query || titleMatch || mentorMatch) &&
      (!category || offer.category === category) &&
      (!level || offer.level === level);
  });

  if (sort === 'cost-asc') filtered.sort((a, b) => a.cost - b.cost);
  if (sort === 'cost-desc') filtered.sort((a, b) => b.cost - a.cost);
  if (sort === 'rating-desc') filtered.sort((a, b) => b.rating - a.rating);

  $('#resultCount').textContent = `${filtered.length} ${filtered.length === 1 ? 'skill' : 'skills'} found`;
  const grid = $('#offerGrid');
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><span>⌕</span><strong>No skills match your search</strong><p>Try another keyword or clear your filters to see all available offers.</p></div>`;
    return;
  }

  grid.innerHTML = filtered.map(offer => {
    const openSlots = getOpenSlots(offer).length;
    const isOwn = offer.mentorId === currentMemberId;
    const fullyBooked = openSlots === 0;
    const poster = offer.poster || categoryIcon(offer.category);
    const posterTitle = offer.posterTitle || offer.title.toUpperCase();
    const posterSub = offer.posterSub || 'SHARE WHAT YOU KNOW';
    const rating = Number(offer.rating || 0).toFixed(1);
    return `
      <article class="offer-card">
        <div class="poster ${categoryClass(offer.category)}">
          <span class="poster-tag">SKILLSWAP / CLASS</span>
          <div class="poster-art-copy"><span class="poster-overline">${escapeHTML(offer.category.toUpperCase())} · ${escapeHTML(offer.level.toUpperCase())}</span><strong>${escapeHTML(posterTitle)}</strong><small>${escapeHTML(posterSub)}</small></div>
          <div class="poster-symbol" aria-hidden="true">${escapeHTML(poster)}</div>
        </div>
        <div class="offer-content">
          <div class="offer-topline"><span class="category-pill">${escapeHTML(offer.category)}</span><span class="level-label">${escapeHTML(offer.level)}</span></div>
          <h3>${escapeHTML(offer.title)}</h3>
          <div class="mentor-line"><span class="mentor-avatar">${escapeHTML((offer.mentorName || 'M').split(' ').map(part => part[0]).join('').slice(0, 2))}</span> ${escapeHTML(offer.mentorName || 'Mentor')}</div>
          <div class="offer-meta"><span>◷ ${offer.duration} min</span><span class="rating">★ ${rating}</span><span>▦ ${openSlots} open slots</span></div>
          <div class="offer-bottom"><div class="offer-price">${offer.cost} <small>TIME CREDITS</small></div>
            <button class="offer-button" type="button" data-action="book" data-offer-id="${escapeHTML(offer.id)}" ${isOwn || fullyBooked ? 'disabled' : ''}>
              ${isOwn ? 'Your own offer' : fullyBooked ? 'Fully booked' : 'View time slots ↗'}
            </button>
          </div>
          ${fullyBooked ? '<div class="fully-booked" style="margin-top:8px">No open slots at the moment</div>' : ''}
        </div>
      </article>`;
  }).join('');
}

function renderRecommendations() {
  const learnerBookings = bookings.filter(booking => booking.learnerId === currentMemberId && booking.status !== 'Cancelled');
  const categoryCounts = {};
  learnerBookings.forEach(booking => {
    const offer = getOffer(booking.offerId);
    if (offer) categoryCounts[offer.category] = (categoryCounts[offer.category] || 0) + 1;
  });
  const favoriteCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  const panel = $('#recommendationPanel');
  if (!favoriteCategory) {
    panel.classList.add('hidden');
    return;
  }
  const suggestions = offers.filter(offer => offer.category === favoriteCategory && offer.mentorId !== currentMemberId && getOpenSlots(offer).length > 0);
  if (!suggestions.length) {
    panel.classList.add('hidden');
    return;
  }
  panel.innerHTML = `<span class="rec-icon">✧</span><div><strong>Picked for your learning path: ${escapeHTML(favoriteCategory)}</strong><p>Because you've booked sessions in this category. Explore ${suggestions.length} available ${suggestions.length === 1 ? 'offer' : 'offers'} to keep building momentum.</p></div>`;
  panel.classList.remove('hidden');
}

function openBookingDialog(offerId) {
  const offer = getOffer(offerId);
  if (!offer) return;
  if (offer.mentorId === currentMemberId) {
    showToast('You cannot book your own offer.', 'error');
    return;
  }
  if (getCurrentUser().balance < offer.cost) {
    showToast('You do not have enough credits for this session.', 'error');
    return;
  }
  if (getActiveBookings(currentMemberId).length >= MAX_ACTIVE_BOOKINGS) {
    showToast('You already have 3 active bookings. Complete or cancel one first.', 'error');
    return;
  }
  const slots = getOpenSlots(offer);
  if (!slots.length) {
    showToast('This offer is fully booked.', 'warning');
    return;
  }
  selectedOfferId = offerId;
  selectedSlotId = null;
  $('#bookingDialogTitle').textContent = offer.title;
  $('#bookingDialogDescription').textContent = `With ${offer.mentorName} · ${offer.duration} minutes · Choose one available time slot.`;
  $('#bookingCostLabel').textContent = `${offer.cost} credits · Balance after booking: ${getCurrentUser().balance - offer.cost}`;
  $('#confirmBooking').disabled = true;
  $('#bookingSlotList').innerHTML = slots.map(slot => `
    <button class="slot-choice" type="button" data-action="choose-slot" data-slot-id="${escapeHTML(slot.id)}">
      <span><strong>${escapeHTML(formatDateTime(slot.start))}</strong><small>${offer.duration}-minute session · 1 learner per slot</small></span>
      <span class="slot-radio">✓</span>
    </button>`).join('');
  $('#bookingDialog').showModal();
}

function chooseBookingSlot(slotId) {
  selectedSlotId = slotId;
  $$('.slot-choice', $('#bookingSlotList')).forEach(button => {
    button.classList.toggle('selected', button.dataset.slotId === slotId);
  });
  $('#confirmBooking').disabled = false;
}

function confirmBooking() {
  const offer = getOffer(selectedOfferId);
  const user = getCurrentUser();
  if (!offer || !selectedSlotId) {
    showToast('Choose an available time slot first.', 'error');
    return;
  }
  if (offer.mentorId === currentMemberId) {
    $('#bookingDialog').close();
    showToast('You cannot book your own offer.', 'error');
    return;
  }
  const active = getActiveBookings(currentMemberId);
  if (active.length >= MAX_ACTIVE_BOOKINGS) {
    $('#bookingDialog').close();
    showToast('Booking limit reached: maximum 3 active sessions.', 'error');
    return;
  }
  if (user.balance < offer.cost) {
    $('#bookingDialog').close();
    showToast('Not enough credits. Your balance has not changed.', 'error');
    return;
  }
  const slot = (offer.slots || []).find(item => item.id === selectedSlotId);
  if (!slot) {
    $('#bookingDialog').close();
    showToast('That slot has just been taken. Please choose another.', 'error');
    renderAll();
    return;
  }
  const start = new Date(slot.start).getTime();
  const now = Date.now();
  if (!Number.isFinite(start) || start <= now || start > now + SEVEN_DAYS_MS) {
    $('#bookingDialog').close();
    showToast('That slot is in the past or outside the next 7 days.', 'error');
    renderAll();
    return;
  }
  const end = start + offer.duration * 60000;
  const hasOverlap = active.some(booking => {
    const otherOffer = getOffer(booking.offerId);
    if (!otherOffer) return false;
    const otherStart = new Date(booking.start).getTime();
    const otherEnd = otherStart + otherOffer.duration * 60000;
    return start < otherEnd && end > otherStart;
  });
  if (hasOverlap) {
    $('#bookingDialog').close();
    showToast('You already have another session overlapping this time.', 'error');
    return;
  }
  const bookingId = makeId('SS');
  const booking = {
    id: bookingId,
    offerId: offer.id,
    learnerId: currentMemberId,
    mentorId: offer.mentorId,
    start: slot.start,
    duration: offer.duration,
    cost: offer.cost,
    status: 'Booked',
    createdAt: new Date().toISOString(),
    rating: null,
    review: ''
  };
  offer.slots = offer.slots.filter(item => item.id !== slot.id);
  user.balance -= offer.cost;
  addLedgerEntry(currentMemberId, 'booking', -offer.cost, `Booking: ${offer.title}`, bookingId);
  bookings.push(booking);
  saveData();
  $('#bookingDialog').close();
  selectedOfferId = null;
  selectedSlotId = null;
  renderAll();
  showToast(`Booked successfully · Booking ID ${bookingId}`);
}

function cancelBooking(bookingId) {
  const booking = bookings.find(item => item.id === bookingId);
  if (!booking || booking.status !== 'Booked') {
    showToast('Only booked sessions can be cancelled.', 'error');
    return;
  }
  if (booking.learnerId !== currentMemberId) {
    showToast('Only the learner who made this booking can cancel it.', 'error');
    return;
  }
  const offer = getOffer(booking.offerId);
  const hoursRemaining = (new Date(booking.start).getTime() - Date.now()) / 3600000;
  const fullRefund = hoursRemaining >= 2;
  const refundAmount = fullRefund ? booking.cost : Math.floor(booking.cost / 2);
  const message = fullRefund
    ? `Cancel ${offer?.title || 'this session'}? You will receive all ${refundAmount} credits back.`
    : `Less than 2 hours remain. Cancel this session and receive ${refundAmount} of ${booking.cost} credits back (50%, rounded down)?`;
  if (!window.confirm(message)) return;

  booking.status = 'Cancelled';
  booking.cancelledAt = new Date().toISOString();
  booking.refundAmount = refundAmount;
  getCurrentUser().balance += refundAmount;
  addLedgerEntry(currentMemberId, 'refund', refundAmount, `Cancellation refund: ${offer?.title || 'Session'}`, booking.id);

  // The brief says cancellation releases the slot. It is shown again only while it is still in the future and within 7 days.
  if (offer && new Date(booking.start).getTime() > Date.now() && new Date(booking.start).getTime() <= Date.now() + SEVEN_DAYS_MS) {
    if (!offer.slots.some(slot => slot.start === booking.start)) {
      offer.slots.push({ id: makeId('SLOT'), start: booking.start });
      offer.slots.sort((a, b) => new Date(a.start) - new Date(b.start));
    }
  }
  saveData();
  renderAll();
  showToast(`Session cancelled · ${refundAmount} credit${refundAmount === 1 ? '' : 's'} refunded.`);
}

function completeBooking(bookingId) {
  const booking = bookings.find(item => item.id === bookingId);
  if (!booking || booking.status !== 'Booked') {
    showToast('Only booked sessions can be marked completed.', 'error');
    return;
  }
  if (booking.mentorId !== currentMemberId) {
    showToast('Only the assigned mentor can complete this session.', 'error');
    return;
  }
  if (Date.now() < new Date(booking.start).getTime()) {
    showToast('This session cannot be completed before its start time.', 'error');
    return;
  }
  const offer = getOffer(booking.offerId);
  if (!window.confirm(`Mark ${offer?.title || 'this session'} as completed? ${booking.cost} credits will be added to your wallet.`)) return;
  booking.status = 'Completed';
  booking.completedAt = new Date().toISOString();
  users[currentMemberId].balance += booking.cost;
  addLedgerEntry(currentMemberId, 'earning', booking.cost, `Teaching earned: ${offer?.title || 'Session'}`, booking.id);
  saveData();
  renderAll();
  showToast(`Session completed · ${booking.cost} credits earned.`);
}

function openReviewDialog(bookingId) {
  const booking = bookings.find(item => item.id === bookingId);
  if (!booking || booking.status !== 'Completed' || booking.learnerId !== currentMemberId || booking.rating !== null) {
    showToast('This session is not eligible for another rating.', 'error');
    return;
  }
  const offer = getOffer(booking.offerId);
  $('#reviewBookingId').value = booking.id;
  $('#reviewSessionTitle').textContent = `How was your session with ${getMemberName(booking.mentorId)} for ${offer?.title || 'this skill'}?`;
  $('#reviewRating').value = '';
  $('#reviewText').value = '';
  $('#reviewDialog').showModal();
}

function submitReview(event) {
  event.preventDefault();
  const bookingId = $('#reviewBookingId').value;
  const booking = bookings.find(item => item.id === bookingId);
  const rating = Number($('#reviewRating').value);
  if (!booking || booking.status !== 'Completed' || booking.learnerId !== currentMemberId || booking.rating !== null) {
    $('#reviewDialog').close();
    showToast('This session cannot be rated again.', 'error');
    return;
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    showToast('Choose a rating from 1 to 5.', 'error');
    return;
  }
  const offer = getOffer(booking.offerId);
  if (!offer) return;
  booking.rating = rating;
  booking.review = $('#reviewText').value.trim().slice(0, 300);
  offer.ratings = Array.isArray(offer.ratings) ? offer.ratings : [];
  offer.ratings.push({ bookingId: booking.id, rating, date: new Date().toISOString() });
  const oldCount = Number(offer.ratingCount) || 0;
  const oldAverage = Number(offer.rating) || 0;
  offer.rating = Number(((oldAverage * oldCount + rating) / (oldCount + 1)).toFixed(2));
  offer.ratingCount = oldCount + 1;
  saveData();
  $('#reviewDialog').close();
  renderAll();
  showToast('Thanks for sharing your feedback! The offer rating has been updated.');
}

function createOffer(event) {
  event.preventDefault();
  const title = $('#offerTitle').value.trim();
  const category = $('#offerCategory').value;
  const level = $('#offerLevel').value;
  const duration = Number($('#offerDuration').value);
  const cost = Number($('#offerCost').value);
  const slotInputs = $$('.slot-datetime');
  const enteredValues = slotInputs.map(input => input.value.trim()).filter(Boolean);
  const message = $('#offerFormMessage');
  message.textContent = '';

  if (!title || title.length < 3) {
    message.textContent = 'Please enter a skill title with at least 3 characters.';
    return;
  }
  if (!category || !['Technology','Design','Languages','Music','Academics','Business'].includes(category)) {
    message.textContent = 'Please choose a valid category.';
    return;
  }
  if (!['Beginner','Intermediate','Advanced'].includes(level)) {
    message.textContent = 'Please choose a valid skill level.';
    return;
  }
  if (![30, 60].includes(duration) || !Number.isInteger(cost) || cost < 1 || cost > 5) {
    message.textContent = 'Duration must be 30 or 60 minutes and cost must be 1–5 credits.';
    return;
  }
  if (!enteredValues.length) {
    message.textContent = 'Add at least one available time slot.';
    return;
  }
  if (enteredValues.length !== new Set(enteredValues).size) {
    message.textContent = 'Remove duplicate time slots.';
    return;
  }
  const now = Date.now();
  const slotDates = enteredValues.map(value => new Date(value));
  const invalidSlot = slotDates.find(date => !Number.isFinite(date.getTime()) || date.getTime() <= now || date.getTime() > now + SEVEN_DAYS_MS);
  if (invalidSlot) {
    message.textContent = 'Every slot must be in the future and within the next 7 days.';
    return;
  }

  const newOffer = {
    id: makeId('OFFER'),
    title,
    mentorId: currentMemberId,
    mentorName: getCurrentUser().name,
    category,
    level,
    duration,
    cost,
    rating: 0,
    ratingCount: 0,
    ratings: [],
    poster: categoryIcon(category),
    posterTitle: title.toUpperCase().slice(0, 26),
    posterSub: 'SHARE WHAT YOU KNOW',
    slots: slotDates.map(date => ({ id: makeId('SLOT'), start: date.toISOString() }))
  };
  offers.unshift(newOffer);
  saveData();
  event.target.reset();
  $('#slotFields').innerHTML = `<div class="slot-input-row"><input class="form-input slot-datetime" type="datetime-local" required aria-label="Available slot 1"><span class="slot-index">01</span></div>`;
  message.textContent = 'Your skill offer has been published.';
  renderAll();
  showToast('New skill offer published successfully.');
}

function renderWallet() {
  const user = getCurrentUser();
  $('#walletBalance').textContent = user.balance;
  $('#walletMemberName').textContent = user.name;
  const ledger = [...user.ledger].sort((a, b) => new Date(b.date) - new Date(a.date));
  $('#ledgerCount').textContent = `${ledger.length} ${ledger.length === 1 ? 'transaction' : 'transactions'}`;
  $('#ledgerReconciliation').textContent = `${STARTING_CREDITS + ledger.reduce((sum, entry) => sum + Number(entry.amount || 0), 0)} credits`;
  $('#ledgerEmpty').classList.toggle('hidden', ledger.length > 0);
  $('.table-wrap').classList.toggle('hidden', ledger.length === 0);
  $('#ledgerBody').innerHTML = ledger.map(entry => {
    const amount = Number(entry.amount || 0);
    const amountText = `${amount > 0 ? '+' : ''}${amount}`;
    const typeLabel = ({ booking: 'Booking', refund: 'Refund', earning: 'Earning' })[entry.type] || entry.type;
    return `<tr><td>${escapeHTML(entry.description)}</td><td>${escapeHTML(entry.sessionId || '—')}</td><td>${escapeHTML(formatDateTime(entry.date))}</td><td>${escapeHTML(typeLabel)}</td><td class="align-right ${amount > 0 ? 'positive' : amount < 0 ? 'negative' : ''}">${amountText}</td></tr>`;
  }).join('');
}

function renderSessions() {
  const allMine = bookings.filter(booking => booking.learnerId === currentMemberId).sort((a, b) => new Date(a.start) - new Date(b.start));
  const filtered = currentSessionFilter === 'all' ? allMine : allMine.filter(booking => booking.status === currentSessionFilter);
  $('#sessionSummary').textContent = `${allMine.length} ${allMine.length === 1 ? 'session' : 'sessions'}`;
  const container = $('#sessionList');
  if (!filtered.length) {
    const text = currentSessionFilter === 'all' ? 'Your learning journey starts with one session.' : `No ${currentSessionFilter.toLowerCase()} sessions to show.`;
    container.innerHTML = `<div class="empty-state"><span>▦</span><strong>${currentSessionFilter === 'all' ? 'No sessions booked yet' : 'Nothing here yet'}</strong><p>${text}</p><button class="button button-primary" type="button" data-go-page="marketplace">Explore the marketplace ↗</button></div>`;
    return;
  }
  container.innerHTML = filtered.map(booking => {
    const offer = getOffer(booking.offerId);
    const date = formatDateParts(booking.start);
    const statusClass = booking.status === 'Booked' ? 'status-booked' : booking.status === 'Completed' ? 'status-completed' : 'status-cancelled';
    let action = '';
    if (booking.status === 'Booked') action = `<button class="danger-btn" type="button" data-action="cancel" data-booking-id="${escapeHTML(booking.id)}">Cancel booking</button>`;
    if (booking.status === 'Completed' && booking.rating === null) action = `<button class="secondary-btn" type="button" data-action="review" data-booking-id="${escapeHTML(booking.id)}">Rate session</button>`;
    if (booking.status === 'Completed' && booking.rating !== null) action = `<span class="status-pill status-completed">★ Rated ${booking.rating}/5</span>`;
    const refundNote = booking.status === 'Cancelled' ? `<p class="session-id">Refund issued: ${Number(booking.refundAmount || 0)} credits</p>` : '';
    return `<article class="session-card"><div class="session-date-block"><strong>${date.day}</strong><span>${date.month} · ${date.weekday}</span></div><div class="session-info"><h3>${escapeHTML(offer?.title || 'Skill session')}</h3><p>Mentor: ${escapeHTML(getMemberName(booking.mentorId))} · ${booking.duration || offer?.duration || 0} minutes</p><p>${escapeHTML(formatDateTime(booking.start))}</p><p class="session-id">Booking ID: ${escapeHTML(booking.id)}</p>${refundNote}</div><div class="session-actions"><span class="status-pill ${statusClass}">${escapeHTML(booking.status)}</span><span class="session-cost">${booking.cost} credits<small>SESSION COST</small></span>${action}</div></article>`;
  }).join('');
}

function renderMentorDesk() {
  const mentorBookings = bookings.filter(booking => booking.mentorId === currentMemberId).sort((a, b) => new Date(a.start) - new Date(b.start));
  $('#mentorBookingCount').textContent = `${mentorBookings.length} ${mentorBookings.length === 1 ? 'booking' : 'bookings'}`;
  $('#mentorBookingList').innerHTML = mentorBookings.length ? mentorBookings.map(booking => {
    const offer = getOffer(booking.offerId);
    const canComplete = booking.status === 'Booked' && Date.now() >= new Date(booking.start).getTime();
    let action = '';
    if (booking.status === 'Booked') {
      action = `<button class="primary-btn" type="button" data-action="complete" data-booking-id="${escapeHTML(booking.id)}">${canComplete ? 'Mark completed' : 'Complete after start'}</button>`;
    }
    return `<div class="mentor-booking-row"><div class="mentor-booking-main"><strong>${escapeHTML(offer?.title || 'Skill session')}</strong><span>Learner: ${escapeHTML(getMemberName(booking.learnerId))} · ${escapeHTML(formatDateTime(booking.start))} · ${booking.cost} credits</span><span>Booking ID: ${escapeHTML(booking.id)} · <b>${escapeHTML(booking.status)}</b></span></div><div class="mentor-booking-actions">${action}</div></div>`;
  }).join('') : `<div class="empty-state"><span>✦</span><strong>No teaching bookings yet</strong><p>When a student books one of your offers, it will appear here in start-time order.</p></div>`;

  const myOffers = offers.filter(offer => offer.mentorId === currentMemberId);
  $('#myOfferCount').textContent = `${myOffers.length} ${myOffers.length === 1 ? 'offer' : 'offers'}`;
  $('#myOfferList').innerHTML = myOffers.length ? myOffers.map(offer => `<div class="my-offer-row"><div class="my-offer-main"><strong>${escapeHTML(offer.title)}</strong><span>${escapeHTML(offer.category)} · ${escapeHTML(offer.level)} · ${offer.duration} min · ${offer.cost} credits</span></div><span class="offer-slots">${getOpenSlots(offer).length} open slots</span></div>`).join('') : `<div class="empty-state"><span>＋</span><strong>You haven't published an offer</strong><p>Create your first skill offer using the form above.</p></div>`;
  renderLeaderboard();
}

function renderLeaderboard() {
  const counts = Object.keys(users).map(memberId => ({
    memberId,
    name: users[memberId].name,
    completed: bookings.filter(booking => booking.mentorId === memberId && booking.status === 'Completed').length
  })).sort((a, b) => b.completed - a.completed || a.name.localeCompare(b.name));
  $('#leaderboardList').innerHTML = counts.map((item, index) => `<div class="leader-row"><span class="leader-rank">${String(index + 1).padStart(2, '0')}</span><span class="leader-name">${escapeHTML(item.name)}</span><span class="leader-count">${item.completed} completed</span></div>`).join('');
}

function exportLedgerCSV() {
  const user = getCurrentUser();
  const rows = [['Date', 'Type', 'Description', 'Session ID', 'Amount']];
  user.ledger.forEach(entry => rows.push([entry.date, entry.type, entry.description, entry.sessionId || '', entry.amount]));
  const csv = rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `skillswap-${currentMemberId}-ledger.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast('Your wallet ledger has been exported.');
}

function addSlotField() {
  const fields = $$('.slot-datetime');
  if (fields.length >= MAX_SLOT_FIELDS) {
    showToast(`You can add up to ${MAX_SLOT_FIELDS} time slots per offer.`, 'warning');
    return;
  }
  const row = document.createElement('div');
  row.className = 'slot-input-row';
  row.innerHTML = `<input class="form-input slot-datetime" type="datetime-local" aria-label="Available slot ${fields.length + 1}"><span class="slot-index">${String(fields.length + 1).padStart(2, '0')}</span><button class="remove-slot" type="button" aria-label="Remove this time slot">×</button>`;
  $('#slotFields').appendChild(row);
}

function resetDemo() {
  if (!window.confirm('Reset SkillSwap to its original demo data? This will erase demo bookings, reviews, offers and wallet transactions in this browser.')) return;
  Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));
  users = clone(DEMO_MEMBERS);
  bookings = [];
  currentMemberId = 'alex';
  offers = SEED_OFFER_DETAILS.map((detail, index) => ({
    ...clone(detail),
    mentorName: DEMO_MEMBERS[detail.mentorId].name,
    slots: createSeedSlots(index),
    ratings: []
  }));
  currentSessionFilter = 'all';
  $('#memberSelect').value = currentMemberId;
  $('#searchInput').value = '';
  $('#categoryFilter').value = '';
  $('#levelFilter').value = '';
  $('#sortFilter').value = 'featured';
  saveData();
  showPage('marketplace');
  showToast('Demo data has been reset.');
}

function renderAll() {
  renderHeader();
  renderOfferCards();
  renderRecommendations();
  renderWallet();
  renderSessions();
  renderMentorDesk();
}

function applySavedTheme() {
  const theme = localStorage.getItem(STORAGE_KEYS.theme);
  document.body.classList.toggle('dark', theme === 'dark');
  $('#themeToggle').textContent = theme === 'dark' ? '☀' : '☾';
  $('#themeToggle').setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
}

/* Event delegation for dynamically-rendered actions. */
document.addEventListener('click', event => {
  const pageButton = event.target.closest('[data-go-page]');
  if (pageButton) showPage(pageButton.dataset.goPage);

  const offerButton = event.target.closest('[data-action="book"]');
  if (offerButton) openBookingDialog(offerButton.dataset.offerId);

  const slotButton = event.target.closest('[data-action="choose-slot"]');
  if (slotButton) chooseBookingSlot(slotButton.dataset.slotId);

  const cancelButton = event.target.closest('[data-action="cancel"]');
  if (cancelButton) cancelBooking(cancelButton.dataset.bookingId);

  const reviewButton = event.target.closest('[data-action="review"]');
  if (reviewButton) openReviewDialog(reviewButton.dataset.bookingId);

  const completeButton = event.target.closest('[data-action="complete"]');
  if (completeButton) completeBooking(completeButton.dataset.bookingId);
});

$$('.nav-link').forEach(button => button.addEventListener('click', () => showPage(button.dataset.page)));

/* Clicking either SkillSwap logo returns to Marketplace */
$$('.brand[href="#top"]').forEach(brand => {
    brand.addEventListener('click', event => {
        event.preventDefault();
        showPage('marketplace');
    });
});


$('#exploreSkills').addEventListener('click', () => {
    const marketplaceHeading = document.querySelector(
        '#page-marketplace .marketplace-heading'
    );

    if (marketplaceHeading) {
        marketplaceHeading.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }
});

$('#memberSelect').addEventListener('change', event => {
  currentMemberId = event.target.value;
  saveData();
  renderAll();
  showToast(`Switched to ${getCurrentUser().name}.`);
});
['searchInput', 'categoryFilter', 'levelFilter', 'sortFilter'].forEach(id => {
  const element = document.getElementById(id);
  element.addEventListener(id === 'searchInput' ? 'input' : 'change', renderOfferCards);
});
$('#clearFilters').addEventListener('click', () => {
  $('#searchInput').value = '';
  $('#categoryFilter').value = '';
  $('#levelFilter').value = '';
  $('#sortFilter').value = 'featured';
  renderOfferCards();
});
$('#confirmBooking').addEventListener('click', confirmBooking);
$('#offerForm').addEventListener('submit', createOffer);
$('#addSlotField').addEventListener('click', addSlotField);
$('#slotFields').addEventListener('click', event => {
  const removeButton = event.target.closest('.remove-slot');
  if (!removeButton) return;
  removeButton.closest('.slot-input-row').remove();
  $$('.slot-input-row', $('#slotFields')).forEach((row, index) => {
    const input = $('.slot-datetime', row);
    const number = $('.slot-index', row);
    input.setAttribute('aria-label', `Available slot ${index + 1}`);
    number.textContent = String(index + 1).padStart(2, '0');
  });
});
$('#reviewForm').addEventListener('submit', submitReview);
$('#exportLedger').addEventListener('click', exportLedgerCSV);
$('#resetDemo').addEventListener('click', resetDemo);
$('#themeToggle').addEventListener('click', () => {
  const dark = !document.body.classList.contains('dark');
  document.body.classList.toggle('dark', dark);
  localStorage.setItem(STORAGE_KEYS.theme, dark ? 'dark' : 'light');
  applySavedTheme();
});
$$('.session-tab').forEach(button => button.addEventListener('click', () => {
  currentSessionFilter = button.dataset.sessionFilter;
  $$('.session-tab').forEach(tab => tab.classList.toggle('active', tab === button));
  renderSessions();
}));

/* Keyboard shortcut: / focuses the marketplace search when not typing in a field. */
document.addEventListener('keydown', event => {
  if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    showPage('marketplace');
    $('#searchInput').focus();
  }
});

/* Start the app only after the DOM has been parsed (script is loaded with defer). */
initializeData();
applySavedTheme();
renderAll();
console.info('SkillSwap ready. Demo data is stored in this browser.');
