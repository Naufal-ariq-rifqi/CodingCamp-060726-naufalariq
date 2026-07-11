/**
 * Expense & Budget Visualizer
 * Vanilla JS — TC-1, TC-2, TC-3 compliant
 */

// ─── Constants ────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'ebv_transactions';

const CATEGORY_META = {
  Food:      { icon: '🍔', color: '#f97316' },
  Transport: { icon: '🚌', color: '#3b82f6' },
  Fun:       { icon: '🎉', color: '#a855f7' },
};

// ─── State ────────────────────────────────────────────────────────────────────
let transactions = loadFromStorage();
let chart = null;

// ─── DOM References ───────────────────────────────────────────────────────────
const form          = document.getElementById('transaction-form');
const inputName     = document.getElementById('item-name');
const inputAmount   = document.getElementById('amount');
const selectCat     = document.getElementById('category');
const errorName     = document.getElementById('error-name');
const errorAmount   = document.getElementById('error-amount');
const errorCategory = document.getElementById('error-category');
const totalBalanceEl= document.getElementById('total-balance');
const listEl        = document.getElementById('transaction-list');
const listEmptyEl   = document.getElementById('list-empty');
const chartCanvas   = document.getElementById('spending-chart');
const chartEmptyEl  = document.getElementById('chart-empty');
const chartLegendEl = document.getElementById('chart-legend');
const btnClearAll   = document.getElementById('btn-clear-all');

// ─── Storage ──────────────────────────────────────────────────────────────────
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// ─── Validation ───────────────────────────────────────────────────────────────
function clearErrors() {
  [inputName, inputAmount, selectCat].forEach(el => el.classList.remove('invalid'));
  errorName.textContent = '';
  errorAmount.textContent = '';
  errorCategory.textContent = '';
}

function validateForm() {
  let valid = true;

  const name = inputName.value.trim();
  const amount = inputAmount.value.trim();
  const category = selectCat.value;

  if (!name) {
    inputName.classList.add('invalid');
    errorName.textContent = 'Item name is required.';
    valid = false;
  }

  if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
    inputAmount.classList.add('invalid');
    errorAmount.textContent = 'Enter a valid amount greater than 0.';
    valid = false;
  }

  if (!category) {
    selectCat.classList.add('invalid');
    errorCategory.textContent = 'Please select a category.';
    valid = false;
  }

  return valid;
}

// ─── Add Transaction ──────────────────────────────────────────────────────────
form.addEventListener('submit', function (e) {
  e.preventDefault();
  clearErrors();

  if (!validateForm()) return;

  const transaction = {
    id: Date.now().toString(),
    name: inputName.value.trim(),
    amount: Math.abs(parseFloat(inputAmount.value)),
    category: selectCat.value,
    date: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
  };

  transactions.unshift(transaction); // newest first
  saveToStorage();
  render();

  // Reset form
  form.reset();
  inputName.focus();
});

// Clear inputs error on typing
[inputName, inputAmount, selectCat].forEach(el => {
  el.addEventListener('input', () => {
    el.classList.remove('invalid');
  });
});

// ─── Delete Transaction ───────────────────────────────────────────────────────
function deleteTransaction(id) {
  transactions = transactions.filter(tx => tx.id !== id);
  saveToStorage();
  render();
}

// ─── Clear All ────────────────────────────────────────────────────────────────
btnClearAll.addEventListener('click', () => {
  if (transactions.length === 0) return;
  if (confirm('Delete all transactions? This cannot be undone.')) {
    transactions = [];
    saveToStorage();
    render();
  }
});

// ─── Format Currency ──────────────────────────────────────────────────────────
function formatRupiah(amount) {
  return 'Rp ' + amount.toLocaleString('id-ID');
}

// ─── Render Transaction List ──────────────────────────────────────────────────
function renderList() {
  listEl.innerHTML = '';

  if (transactions.length === 0) {
    listEmptyEl.style.display = 'block';
    return;
  }

  listEmptyEl.style.display = 'none';

  transactions.forEach(tx => {
    const meta = CATEGORY_META[tx.category] || { icon: '💸', color: '#94a3b8' };

    const li = document.createElement('li');
    li.className = 'transaction-item';
    li.dataset.category = tx.category;
    li.innerHTML = `
      <span class="tx-icon">${meta.icon}</span>
      <div class="tx-info">
        <div class="tx-name" title="${escapeHtml(tx.name)}">${escapeHtml(tx.name)}</div>
        <div class="tx-category">${tx.category} · ${tx.date}</div>
      </div>
      <span class="tx-amount">-${formatRupiah(tx.amount)}</span>
      <button class="btn-delete" aria-label="Delete ${escapeHtml(tx.name)}">✕</button>
    `;

    li.querySelector('.btn-delete').addEventListener('click', () => deleteTransaction(tx.id));
    listEl.appendChild(li);
  });
}

// ─── Render Balance ───────────────────────────────────────────────────────────
function renderBalance() {
  const total = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  totalBalanceEl.textContent = formatRupiah(total);
}

// ─── Render Chart ─────────────────────────────────────────────────────────────
function renderChart() {
  // Aggregate by category
  const totals = {};
  transactions.forEach(tx => {
    totals[tx.category] = (totals[tx.category] || 0) + tx.amount;
  });

  const categories = Object.keys(totals);
  const values     = categories.map(c => totals[c]);
  const colors     = categories.map(c => (CATEGORY_META[c] || {}).color || '#94a3b8');

  if (categories.length === 0) {
    // No data: hide canvas, show placeholder
    chartCanvas.style.display = 'none';
    chartEmptyEl.style.display = 'block';
    chartLegendEl.innerHTML = '';
    if (chart) { chart.destroy(); chart = null; }
    return;
  }

  chartCanvas.style.display = 'block';
  chartEmptyEl.style.display = 'none';

  const chartData = {
    labels: categories,
    datasets: [{
      data: values,
      backgroundColor: colors,
      borderWidth: 2,
      borderColor: '#ffffff',
      hoverOffset: 8,
    }],
  };

  if (chart) {
    // Update existing chart
    chart.data = chartData;
    chart.update();
  } else {
    chart = new Chart(chartCanvas, {
      type: 'pie',
      data: chartData,
      options: {
        responsive: true,
        plugins: {
          legend: { display: false }, // custom legend below
          tooltip: {
            callbacks: {
              label: ctx => ` ${formatRupiah(ctx.parsed)}`,
            },
          },
        },
      },
    });
  }

  // Custom legend
  chartLegendEl.innerHTML = categories.map((cat, i) => {
    const pct = ((values[i] / values.reduce((a, b) => a + b, 0)) * 100).toFixed(1);
    return `
      <div class="legend-item">
        <span class="legend-dot" style="background:${colors[i]}"></span>
        <span>${cat} ${pct}%</span>
      </div>`;
  }).join('');
}

// ─── Main Render ──────────────────────────────────────────────────────────────
function render() {
  renderBalance();
  renderList();
  renderChart();
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ─── Init ─────────────────────────────────────────────────────────────────────
render();
