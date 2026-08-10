// Global App State
let currentUser = null;
let invoiceItems = []; // Start completely empty for manual input
let tfItems = []; // Tukar Faktur items list
let sjItems = []; // Surat Jalan items list
let savedInvoices = [];

// Dynamic Columns layout state
let tableColumns = [
  { id: 'partNo', label: 'Part No.', width: '10%', isCore: true },
  { id: 'description', label: 'Description', width: '38%', isCore: true },
  { id: 'units', label: 'Units', width: '10%', isCore: true },
  { id: 'qty', label: 'Qty(F)', width: '10%', isCore: true, isNumber: true },
  { id: 'price', label: 'Price', width: '12%', isCore: true, isNumber: true }
];

// Currency formatter for Rupiah (e.g. 1500000 -> 1.500.000)
function formatRupiah(number) {
  if (number === null || number === undefined || isNaN(number)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(number);
}

// Parse formatted number or standard input back to integer
function parseNumber(val) {
  if (!val) return 0;
  const num = parseFloat(val.toString().replace(/[^0-9.-]+/g, ""));
  return isNaN(num) ? 0 : num;
}

// Toast Notifications Helper
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.remove('hide');
  
  setTimeout(() => {
    toast.classList.add('hide');
  }, 4000);
}

// Spinner Helper
function showLoading(show) {
  const loading = document.getElementById('loading');
  if (show) {
    loading.classList.remove('hide');
  } else {
    loading.classList.add('hide');
  }
}

// Custom Modal Dialog Helpers (Replacement for confirm/prompt)
function showCustomConfirm(title, message, isDanger = false) {
  return new Promise((resolve) => {
    const modal = document.getElementById('dialog-modal');
    const titleEl = document.getElementById('dialog-title');
    const msgEl = document.getElementById('dialog-message');
    const inputContainer = document.getElementById('dialog-input-container');
    const btnCancel = document.getElementById('dialog-btn-cancel');
    const btnConfirm = document.getElementById('dialog-btn-confirm');
    
    titleEl.textContent = title;
    msgEl.textContent = message;
    inputContainer.classList.add('hide'); // Hide input
    
    btnCancel.textContent = 'Batal';
    btnConfirm.textContent = 'Ya, Hapus';
    
    // Style confirm button based on severity
    if (isDanger) {
      btnConfirm.className = 'btn btn-danger btn-sm';
    } else {
      btnConfirm.className = 'btn btn-primary btn-sm';
      btnConfirm.textContent = 'Ya';
    }
    
    modal.classList.remove('hide');
    
    const cleanup = () => {
      modal.classList.add('hide');
      btnConfirm.removeEventListener('click', onConfirm);
      btnCancel.removeEventListener('click', onCancel);
    };
    
    const onConfirm = () => {
      cleanup();
      resolve(true);
    };
    
    const onCancel = () => {
      cleanup();
      resolve(false);
    };
    
    btnConfirm.addEventListener('click', onConfirm);
    btnCancel.addEventListener('click', onCancel);
  });
}

function showCustomPrompt(title, message, placeholder = '') {
  return new Promise((resolve) => {
    const modal = document.getElementById('dialog-modal');
    const titleEl = document.getElementById('dialog-title');
    const msgEl = document.getElementById('dialog-message');
    const inputContainer = document.getElementById('dialog-input-container');
    const inputEl = document.getElementById('dialog-input');
    const btnCancel = document.getElementById('dialog-btn-cancel');
    const btnConfirm = document.getElementById('dialog-btn-confirm');
    
    titleEl.textContent = title;
    msgEl.textContent = message;
    inputContainer.classList.remove('hide'); // Show input
    inputEl.value = '';
    inputEl.placeholder = placeholder;
    
    btnCancel.textContent = 'Batal';
    btnConfirm.textContent = 'Tambah';
    btnConfirm.className = 'btn btn-primary btn-sm';
    
    modal.classList.remove('hide');
    inputEl.focus();
    
    const cleanup = () => {
      modal.classList.add('hide');
      btnConfirm.removeEventListener('click', onConfirm);
      btnCancel.removeEventListener('click', onCancel);
      inputEl.onkeydown = null;
    };
    
    const onConfirm = () => {
      const val = inputEl.value.trim();
      cleanup();
      resolve(val || null);
    };
    
    const onCancel = () => {
      cleanup();
      resolve(null);
    };
    
    btnConfirm.addEventListener('click', onConfirm);
    btnCancel.addEventListener('click', onCancel);
    
    inputEl.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onConfirm();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
  });
}

// ==========================================================================
// SESSION & AUTHENTICATION FLOW
// ==========================================================================
async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.status === 200) {
      const data = await res.json();
      if (data.loggedIn) {
        currentUser = data.user;
        document.getElementById('user-display-name').textContent = currentUser.username;
        document.getElementById('user-display-role').textContent = currentUser.role;
        
        // Show/hide admin panels
        const adminElements = document.querySelectorAll('.admin-only');
        adminElements.forEach(el => {
          if (currentUser.role === 'admin') {
            el.classList.remove('hide');
          } else {
            el.classList.add('hide');
          }
        });

        document.getElementById('login-view').classList.add('hide');
        document.getElementById('app-view').classList.remove('hide');
        return true;
      }
    }
  } catch (err) {
    console.error('Error checking auth:', err);
  }
  
  // Redirect to login view if not logged in
  currentUser = null;
  document.getElementById('app-view').classList.add('hide');
  document.getElementById('login-view').classList.remove('hide');
  window.location.hash = '';
  return false;
}

// Login Submit
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const usernameVal = document.getElementById('username').value.trim();
  const passwordVal = document.getElementById('password').value;

  showLoading(true);
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameVal, password: passwordVal })
    });
    const data = await res.json();
    showLoading(false);
    
    if (res.status === 200) {
      showToast(data.message || 'Login sukses!');
      document.getElementById('username').value = '';
      document.getElementById('password').value = '';
      const authenticated = await checkAuth();
      if (authenticated) {
        window.location.hash = '#maker';
      }
    } else {
      showToast(data.message || 'Gagal login.', 'danger');
    }
  } catch (err) {
    showLoading(false);
    console.error('Error during login:', err);
    showToast('Terjadi kesalahan koneksi server.', 'danger');
  }
});

// Logout Button Action
document.querySelectorAll('.btn-logout').forEach(btn => {
  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    showLoading(true);
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      showLoading(false);
      if (res.status === 200) {
        showToast('Logout berhasil.');
        await checkAuth();
      }
    } catch (err) {
      showLoading(false);
      console.error('Error logging out:', err);
      showToast('Terjadi kesalahan koneksi server.', 'danger');
    }
  });
});

// ==========================================================================
// SPA ROUTER
// ==========================================================================
function handleRoute() {
  if (!currentUser) return; // Wait until logged in

  const hash = window.location.hash || '#maker';
  
  if (hash === '#password') {
    openChangePasswordModal();
    // Kembalikan hash ke halaman sebelumnya agar tidak terjebak di hash #password
    window.history.back();
    return;
  }
  
  // Hide all sections
  document.querySelectorAll('.app-section').forEach(sec => sec.classList.add('hide'));
  document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
  document.querySelectorAll('.mobile-nav-item').forEach(nav => nav.classList.remove('active'));

  if (hash === '#maker') {
    document.getElementById('maker-section').classList.remove('hide');
    document.getElementById('nav-maker').classList.add('active');
    document.getElementById('m-nav-maker').classList.add('active');
    updateLivePreview();
  } else if (hash === '#surat-jalan') {
    document.getElementById('surat-jalan-section').classList.remove('hide');
    document.getElementById('nav-surat-jalan').classList.add('active');
    document.getElementById('m-nav-surat-jalan').classList.add('active');
    updateSjPreview();
  } else if (hash === '#tukar-faktur') {
    document.getElementById('tukar-faktur-section').classList.remove('hide');
    document.getElementById('nav-tukar-faktur').classList.add('active');
    document.getElementById('m-nav-tukar-faktur').classList.add('active');
    updateTfPreview();
  } else if (hash === '#history') {
    document.getElementById('history-section').classList.remove('hide');
    document.getElementById('nav-history').classList.add('active');
    document.getElementById('m-nav-history').classList.add('active');
    loadHistory();
  } else if (hash === '#users') {
    if (currentUser.role !== 'admin') {
      window.location.hash = '#maker';
      showToast('Akses ditolak. Menu ini khusus admin.', 'danger');
      return;
    }
    document.getElementById('users-section').classList.remove('hide');
    document.getElementById('nav-users').classList.add('active');
    document.getElementById('m-nav-users').classList.add('active');
    loadUsers();
  }
}

window.addEventListener('hashchange', handleRoute);

// ==========================================================================
// DYNAMIC COLUMNS MANAGEMENT
// ==========================================================================

// Add Column Click Hook
document.getElementById('btn-add-column').addEventListener('click', async () => {
  const colLabel = await showCustomPrompt('Kolom Baru', 'Masukkan nama kolom baru:', 'Ukuran, Warna, Detail, dll.');
  if (!colLabel || colLabel.trim() === '') return;
  
  const trimmedLabel = colLabel.trim();
  const colId = 'custom_' + Date.now();
  
  // Insert custom columns before 'units' (which is currently index 2)
  const unitsIdx = tableColumns.findIndex(c => c.id === 'units');
  const insertIdx = unitsIdx !== -1 ? unitsIdx : 2;
  
  tableColumns.splice(insertIdx, 0, {
    id: colId,
    label: trimmedLabel,
    width: '12%',
    isCustom: true
  });
  
  // Reduce Description width slightly to allocate space for new column
  const descCol = tableColumns.find(c => c.id === 'description');
  if (descCol) {
    const currentWidth = parseInt(descCol.width);
    if (currentWidth > 20) {
      descCol.width = (currentWidth - 8) + '%';
    }
  }
  
  // Initialize value in current items array
  invoiceItems.forEach(item => {
    item[colId] = '';
  });
  
  renderEditItemsTable();
  updateLivePreview();
  showToast(`Kolom "${trimmedLabel}" berhasil ditambahkan.`);
});

// Delete custom column
async function deleteCustomColumn(colId) {
  const col = tableColumns.find(c => c.id === colId);
  if (!col) return;
  
  const confirmed = await showCustomConfirm('Hapus Kolom', `Apakah Anda yakin ingin menghapus kolom "${col.label}" beserta seluruh isinya?`, true);
  if (confirmed) {
    // Restore description width
    const descCol = tableColumns.find(c => c.id === 'description');
    if (descCol) {
      const currentWidth = parseInt(descCol.width);
      descCol.width = (currentWidth + 8) + '%';
    }
    
    // Filter out column
    tableColumns = tableColumns.filter(c => c.id !== colId);
    
    // Remove values from items
    invoiceItems.forEach(item => {
      delete item[colId];
    });
    
    renderEditItemsTable();
    updateLivePreview();
    showToast('Kolom berhasil dihapus.');
  }
}

// ==========================================================================
// INVOICE FORM EDITOR & LIVE CALCULATION
// ==========================================================================

// Add default blank values on load (everything is empty)
function setDefaultDates() {
  // Clear inputs
  document.getElementById('f-po-no').value = '';
  document.getElementById('f-date').value = '';
  document.getElementById('f-doc-no').value = '';
  document.getElementById('f-cost-center').value = '';
  document.getElementById('f-contact-us').value = '';
  document.getElementById('f-delivery').value = '';
  document.getElementById('f-terms-info').value = '';
  
  document.getElementById('f-to').value = '';
  document.getElementById('f-phone').value = '';
  document.getElementById('f-address').value = '';
  
  document.getElementById('f-shipping').value = '0';
  document.getElementById('f-discount').value = '-';
  const payStatusEl = document.getElementById('f-payment-status');
  if (payStatusEl) payStatusEl.value = 'lunas';
  const customDpEl = document.getElementById('f-dp-custom');
  if (customDpEl) customDpEl.value = '0';
  const customDpContainer = document.getElementById('f-dp-custom-container');
  if (customDpContainer) customDpContainer.classList.add('hide');
  
  // Catatan bank default tetap diisi sebagai kemudahan, tapi bisa di-edit/kosongkan
  document.getElementById('f-notes').value = "Noted : Pembayaran via BCA 63316038xx\na/n Alief Liansyah P";
}

// Add item to array
document.getElementById('btn-add-item').addEventListener('click', () => {
  const newItem = {
    partNo: String(invoiceItems.length + 1).padStart(3, '0'),
    description: '',
    units: 'Pcs',
    qty: 0, // Starts at 0 for clean manual input
    price: 0
  };
  
  // Fill empty values for any custom columns
  tableColumns.forEach(c => {
    if (c.isCustom) {
      newItem[c.id] = '';
    }
  });
  
  invoiceItems.push(newItem);
  renderEditItemsTable();
  updateLivePreview();
});

// Render table for editing items
function renderEditItemsTable() {
  const thead = document.getElementById('items-edit-thead');
  const tbody = document.getElementById('items-edit-tbody');
  
  // 1. Render Header
  let headerHtml = '<tr>';
  tableColumns.forEach(col => {
    if (col.isCustom) {
      headerHtml += `
        <th style="width: ${col.width};">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
            <span>${col.label}</span>
            <button type="button" class="btn-delete-col" onclick="deleteCustomColumn('${col.id}')" title="Hapus Kolom" style="background:none; border:none; color:var(--danger-color); cursor:pointer; font-size:11px; padding:0;">
              <i class="fa-solid fa-circle-xmark"></i>
            </button>
          </div>
        </th>`;
    } else {
      headerHtml += `<th style="width: ${col.width};">${col.label}</th>`;
    }
  });
  headerHtml += '<th style="width: 6%;"></th>'; // Delete row button header
  headerHtml += '</tr>';
  thead.innerHTML = headerHtml;
  
  // 2. Render Rows
  tbody.innerHTML = '';
  
  if (invoiceItems.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td colspan="${tableColumns.length + 1}" class="text-center" style="color:var(--text-placeholder); padding:20px 0;">Klik "Tambah Item" untuk mengisi daftar barang</td>`;
    tbody.appendChild(tr);
    return;
  }
  
  invoiceItems.forEach((item, index) => {
    const tr = document.createElement('tr');
    
    let rowCells = '';
    tableColumns.forEach(col => {
      const val = item[col.id] !== undefined ? item[col.id] : '';
      if (col.id === 'qty' || col.id === 'price') {
        rowCells += `<td><input type="number" value="${val}" min="0" data-field="${col.id}" data-index="${index}"></td>`;
      } else {
        rowCells += `<td><input type="text" value="${val}" placeholder="..." data-field="${col.id}" data-index="${index}"></td>`;
      }
    });
    
    // Add delete action
    rowCells += `
      <td class="text-center">
        <button type="button" class="btn btn-danger btn-sm btn-delete-item" data-index="${index}" style="min-height: 32px; padding: 4px 8px;">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    `;
    
    tr.innerHTML = rowCells;
    tbody.appendChild(tr);
  });
  
  // Hook up event listeners for inputs
  tbody.querySelectorAll('input').forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index);
      const field = e.target.dataset.field;
      let val = e.target.value;
      
      if (field === 'qty') {
        val = parseInt(val);
        if (isNaN(val)) val = 0;
      } else if (field === 'price') {
        val = parseFloat(val);
        if (isNaN(val)) val = 0;
      }
      
      invoiceItems[idx][field] = val;
      
      // If updating quantity or price, we update amount column for that row inline for speed,
      // then trigger full calculations and live preview update
      updateLivePreview();
    });
  });
  
  // Hook up delete buttons
  tbody.querySelectorAll('.btn-delete-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(e.currentTarget.dataset.index);
      invoiceItems.splice(idx, 1);
      renderEditItemsTable();
      updateLivePreview();
    });
  });
}

// Calculate totals and update target paper invoice preview
function updateLivePreview() {
  // 1. Gather document info
  const poNo = document.getElementById('f-po-no').value || '-';
  const invoiceDate = document.getElementById('f-date').value || '-';
  const docNo = document.getElementById('f-doc-no').value || '-';
  const costCenter = document.getElementById('f-cost-center').value || '-';
  const contactUs = document.getElementById('f-contact-us').value || '-';
  const delivery = document.getElementById('f-delivery').value || '-';
  const termsInfo = document.getElementById('f-terms-info').value || '-';
  
  const to = document.getElementById('f-to').value || '-';
  const phone = document.getElementById('f-phone').value || '-';
  const address = document.getElementById('f-address').value || '-';
  
  const shippingVal = parseFloat(document.getElementById('f-shipping').value) || 0;
  const discountText = document.getElementById('f-discount').value || '-';
  const paymentStatus = document.getElementById('f-payment-status')?.value || 'lunas';
  const customDpVal = parseFloat(document.getElementById('f-dp-custom')?.value) || 0;
  const notesText = document.getElementById('f-notes').value || '';
  
  // 2. Map updates to Preview Element text content
  document.getElementById('p-po-no').textContent = poNo;
  document.getElementById('p-invoice-date').textContent = poNo !== '-' ? `Date : ${invoiceDate}` : `Date : ${invoiceDate}`;
  // Wait, if date is empty, show empty.
  document.getElementById('p-invoice-date').textContent = invoiceDate !== '-' ? `Date : ${invoiceDate}` : 'Date : -';
  document.getElementById('p-doc-no').textContent = docNo;
  document.getElementById('p-cost-center').textContent = costCenter;
  document.getElementById('p-contact-us').textContent = contactUs;
  document.getElementById('p-delivery').textContent = delivery;
  document.getElementById('p-terms-info').textContent = termsInfo;
  
  document.getElementById('p-to').textContent = to;
  document.getElementById('p-phone').textContent = phone;
  document.getElementById('p-address').textContent = address;

  // 3. Render items table headers in preview dynamically
  const previewThead = document.getElementById('invoice-preview-thead');
  let headerHtml = '<tr>';
  tableColumns.forEach(col => {
    const alignmentClass = (col.id === 'qty') ? 'text-center' : (col.id === 'price') ? 'text-right' : '';
    headerHtml += `<th style="width: ${col.width};" class="${alignmentClass}">${col.label}</th>`;
  });
  headerHtml += '<th style="width: 12%;" class="text-right">Amount</th></tr>';
  previewThead.innerHTML = headerHtml;

  // 4. Render items rows in preview dynamically
  const previewTbody = document.getElementById('p-items-tbody');
  previewTbody.innerHTML = '';
  
  let totalSum = 0;
  
  if (invoiceItems.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td colspan="${tableColumns.length + 1}" class="text-center" style="color:#777; height:40px;">Belum ada item</td>`;
    previewTbody.appendChild(tr);
  } else {
    invoiceItems.forEach(item => {
      const amount = (item.qty || 0) * (item.price || 0);
      totalSum += amount;
      
      const tr = document.createElement('tr');
      let rowHtml = '';
      
      tableColumns.forEach(col => {
        const val = item[col.id] !== undefined ? item[col.id] : '';
        if (col.id === 'qty') {
          rowHtml += `<td class="text-center">${val}</td>`;
        } else if (col.id === 'price') {
          rowHtml += `<td class="text-right">${val > 0 ? formatRupiah(val) : '0'}</td>`;
        } else {
          rowHtml += `<td>${val || '&nbsp;'}</td>`;
        }
      });
      
      rowHtml += `<td class="text-right bold-text">${amount > 0 ? formatRupiah(amount) : '0'}</td>`;
      tr.innerHTML = rowHtml;
      previewTbody.appendChild(tr);
    });
  }
  
  // Calculate discount value
  let discountVal = 0;
  if (discountText !== '-' && discountText.trim() !== '') {
    const parsed = parseNumber(discountText);
    if (!isNaN(parsed) && parsed > 0) {
      discountVal = parsed;
    }
  }
  
  const subTotal = totalSum + shippingVal - discountVal;

  let labelSubTotal = 'Sub Total';
  let valSubTotal = subTotal;
  let labelGrandTotal = 'Grand Total';
  let valGrandTotal = subTotal;

  if (paymentStatus === 'dp50') {
    const dpAmt = Math.round(subTotal * 0.5);
    labelSubTotal = 'DP 50%';
    valSubTotal = dpAmt;
    labelGrandTotal = 'Sisa Tagihan';
    valGrandTotal = subTotal - dpAmt;
  } else if (paymentStatus === 'dp_custom') {
    const dpAmt = customDpVal;
    labelSubTotal = 'DP';
    valSubTotal = dpAmt;
    labelGrandTotal = 'Sisa Tagihan';
    valGrandTotal = subTotal - dpAmt;
  }

  // Format values to preview sheet
  document.getElementById('p-total').textContent = formatRupiah(totalSum);
  document.getElementById('p-shipping').textContent = shippingVal > 0 ? formatRupiah(shippingVal) : '-';
  document.getElementById('p-discount').textContent = discountVal > 0 ? formatRupiah(discountVal) : discountText;

  const pSubLabel = document.getElementById('p-subtotal-label');
  if (pSubLabel) pSubLabel.textContent = labelSubTotal;
  document.getElementById('p-subtotal').textContent = formatRupiah(valSubTotal);

  const pGrandLabel = document.getElementById('p-grandtotal-label');
  if (pGrandLabel) pGrandLabel.textContent = labelGrandTotal;
  document.getElementById('p-grandtotal').textContent = formatRupiah(valGrandTotal);
  
  // Format payment notes
  const notesBox = document.getElementById('p-notes-box');
  if (notesText.trim() !== '') {
    notesBox.classList.remove('hide');
    notesBox.innerHTML = notesText.replace(/\n/g, '<br>');
  } else {
    notesBox.classList.add('hide');
  }
}

// Reset invoice form
document.getElementById('btn-reset-form').addEventListener('click', async () => {
  const confirmed = await showCustomConfirm('Kosongkan Form', 'Apakah Anda yakin ingin mengosongkan form invoice?', false);
  if (confirmed) {
    document.getElementById('invoice-form').reset();
    
    // Clear dynamic columns to defaults
    tableColumns = [
      { id: 'partNo', label: 'Part No.', width: '10%', isCore: true },
      { id: 'description', label: 'Description', width: '38%', isCore: true },
      { id: 'units', label: 'Units', width: '10%', isCore: true },
      { id: 'qty', label: 'Qty(F)', width: '10%', isCore: true, isNumber: true },
      { id: 'price', label: 'Price', width: '12%', isCore: true, isNumber: true }
    ];
    
    setDefaultDates();
    invoiceItems = []; // Completely empty
    renderEditItemsTable();
    updateLivePreview();
    showToast('Form berhasil dikosongkan.');
  }
});

// Save Invoice to DB API
document.getElementById('btn-save-invoice').addEventListener('click', async () => {
  const poNo = document.getElementById('f-po-no').value.trim();
  const dateVal = document.getElementById('f-date').value.trim();
  const toVal = document.getElementById('f-to').value.trim();
  
  if (!poNo || !dateVal || !toVal) {
    showToast('Mohon lengkapi kolom wajib (*): No. PO, Tanggal Invoice, dan Penerima.', 'danger');
    return;
  }
  
  const shippingVal = parseFloat(document.getElementById('f-shipping').value) || 0;
  const discountText = document.getElementById('f-discount').value.trim();
  let discountVal = 0;
  if (discountText !== '-' && discountText !== '') {
    const parsed = parseNumber(discountText);
    if (!isNaN(parsed) && parsed > 0) discountVal = parsed;
  }
  let totalItems = 0;
  invoiceItems.forEach(it => {
    totalItems += ((parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0));
  });
  const subTotal = totalItems + shippingVal - discountVal;

  const paymentStatus = document.getElementById('f-payment-status')?.value || 'lunas';
  const customDpVal = parseFloat(document.getElementById('f-dp-custom')?.value) || 0;

  let dpAmount = 0;
  if (paymentStatus === 'dp50') {
    dpAmount = Math.round(subTotal * 0.5);
  } else if (paymentStatus === 'dp_custom') {
    dpAmount = customDpVal;
  }
  const sisaTagihan = subTotal - dpAmount;

  const invoiceData = {
    poNo,
    date: dateVal,
    docNo: document.getElementById('f-doc-no').value.trim(),
    costCenter: document.getElementById('f-cost-center').value.trim(),
    contactUs: document.getElementById('f-contact-us').value.trim(),
    delivery: document.getElementById('f-delivery').value.trim(),
    termsInfo: document.getElementById('f-terms-info').value.trim(),
    to: toVal,
    phone: document.getElementById('f-phone').value.trim(),
    address: document.getElementById('f-address').value.trim(),
    tableColumns, // Save dynamic columns configuration for history render!
    items: invoiceItems,
    shipping: shippingVal,
    discount: discountText,
    paymentStatus,
    dpAmount,
    dp: dpAmount,
    sisaTagihan,
    notes: document.getElementById('f-notes').value.trim()
  };
  
  showLoading(true);
  try {
    const res = await fetch('/api/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invoiceData)
    });
    const data = await res.json();
    showLoading(false);
    
    if (res.status === 201) {
      showToast(data.message || 'Invoice berhasil disimpan.');
      
      // Reset variables and view
      document.getElementById('invoice-form').reset();
      setDefaultDates();
      invoiceItems = [];
      tableColumns = [
        { id: 'partNo', label: 'Part No.', width: '10%', isCore: true },
        { id: 'description', label: 'Description', width: '38%', isCore: true },
        { id: 'units', label: 'Units', width: '10%', isCore: true },
        { id: 'qty', label: 'Qty(F)', width: '10%', isCore: true, isNumber: true },
        { id: 'price', label: 'Price', width: '12%', isCore: true, isNumber: true }
      ];
      renderEditItemsTable();
      
      window.location.hash = '#history';
    } else {
      showToast(data.message || 'Gagal menyimpan invoice.', 'danger');
    }
  } catch (err) {
    showLoading(false);
    console.error('Error saving invoice:', err);
    showToast('Terjadi kesalahan koneksi server.', 'danger');
  }
});

// ==========================================================================
// INVOICE HISTORY FLOW
// ==========================================================================
async function loadHistory() {
  showLoading(true);
  try {
    const res = await fetch('/api/invoices');
    showLoading(false);
    if (res.status === 200) {
      savedInvoices = await res.json();
      renderHistoryTable();
    } else {
      showToast('Gagal memuat riwayat invoice.', 'danger');
    }
  } catch (err) {
    showLoading(false);
    console.error('Error loading history:', err);
    showToast('Terjadi kesalahan koneksi server.', 'danger');
  }
}

function renderHistoryTable() {
  const tbody = document.getElementById('history-tbody');
  const searchVal = document.getElementById('h-search').value.toLowerCase();
  const sortOrder = document.getElementById('h-sort-order').value;
  
  tbody.innerHTML = '';
  
  // Filter invoices
  let filtered = savedInvoices.filter(inv => {
    return (inv.poNo || '').toLowerCase().includes(searchVal) ||
           (inv.noPembayaran || '').toLowerCase().includes(searchVal) ||
           (inv.to || '').toLowerCase().includes(searchVal) ||
           (inv.outlet || '').toLowerCase().includes(searchVal) ||
           (inv.docNo || '').toLowerCase().includes(searchVal);
  });
  
  // Sort
  if (sortOrder === 'oldest') {
    filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  } else {
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  
  if (filtered.length === 0) {
    document.getElementById('history-empty').classList.remove('hide');
    document.getElementById('history-table').classList.add('hide');
    return;
  }
  
  document.getElementById('history-empty').classList.add('hide');
  document.getElementById('history-table').classList.remove('hide');
  
  filtered.forEach(inv => {
    let jenisBadge = '';
    let docNumber = '';
    let recipientName = '';
    let displayTotal = 0;

    if (inv.docType === 'tukar_faktur') {
      jenisBadge = '<span class="badge badge-tf">Tukar Faktur</span>';
      docNumber = 'Tukar Faktur';
      recipientName = inv.outlet;
      displayTotal = inv.totalNominal || 0;
    } else if (inv.docType === 'surat_jalan') {
      jenisBadge = '<span class="badge badge-sj">Surat Jalan</span>';
      docNumber = inv.noPembayaran || 'Surat Jalan';
      recipientName = '-';
      displayTotal = 0;
    } else {
      jenisBadge = '<span class="badge badge-invoice">Invoice</span>';
      docNumber = inv.poNo || '-';
      recipientName = inv.to || '-';
      
      // Compute total sum of invoice items
      let totalItems = 0;
      (inv.items || []).forEach(it => {
        totalItems += ((it.qty || 0) * (it.price || 0));
      });
      
      // Parse discount
      let discountVal = 0;
      if (inv.discount !== '-' && inv.discount !== '') {
        const parsed = parseNumber(inv.discount);
        if (!isNaN(parsed)) discountVal = parsed;
      }
      displayTotal = totalItems + (inv.shipping || 0) - discountVal;
    }
    
    const formattedCreated = new Date(inv.createdAt).toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${jenisBadge}</td>
      <td class="bold-text">${docNumber}</td>
      <td>${inv.date}</td>
      <td>${recipientName}</td>
      <td class="bold-text">Rp ${formatRupiah(displayTotal)}</td>
      <td>${inv.createdBy || '-'}</td>
      <td style="font-size: 12px; color: var(--text-muted);">${formattedCreated}</td>
      <td>
        <div class="table-actions">
          <button class="btn btn-secondary btn-sm btn-view-invoice" data-id="${inv.id}" title="Lihat">
            <i class="fa-solid fa-eye"></i>
          </button>
          <button class="btn btn-danger btn-sm btn-delete-invoice" data-id="${inv.id}" title="Hapus">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  // Hook actions
  tbody.querySelectorAll('.btn-view-invoice').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      const invoice = savedInvoices.find(i => i.id === id);
      if (invoice) {
        showInvoiceModal(invoice);
      }
    });
  });
  
  tbody.querySelectorAll('.btn-delete-invoice').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.id;
      const confirmed = await showCustomConfirm('Hapus Invoice', 'Apakah Anda yakin ingin menghapus invoice ini secara permanen dari riwayat?', true);
      if (confirmed) {
        showLoading(true);
        try {
          const res = await fetch(`/api/invoices/${id}`, { method: 'DELETE' });
          showLoading(false);
          const data = await res.json();
          if (res.status === 200) {
            showToast(data.message || 'Invoice berhasil dihapus.');
            loadHistory();
          } else {
            showToast(data.message || 'Gagal menghapus.', 'danger');
          }
        } catch (err) {
          showLoading(false);
          console.error('Error deleting invoice:', err);
          showToast('Koneksi server gagal.', 'danger');
        }
      }
    });
  });
}

// Hook history filter inputs
document.getElementById('h-search').addEventListener('input', renderHistoryTable);
document.getElementById('h-sort-order').addEventListener('change', renderHistoryTable);

// Modal Management
function showInvoiceModal(inv) {
  const modal = document.getElementById('preview-modal');
  const target = document.getElementById('modal-invoice-render-target');
  
  // Save ID to modal button for download hook
  document.getElementById('modal-btn-download').dataset.poNo = inv.docType === 'tukar_faktur'
    ? `tukar_faktur_${(inv.outlet || '').replace(/\s+/g, '_')}`
    : inv.docType === 'surat_jalan'
    ? `surat_jalan_${(inv.noPembayaran || '').replace(/[\/\s]+/g, '_')}`
    : (inv.poNo || 'invoice');
  
  // Populate target
  target.innerHTML = '';

  if (inv.docType === 'tukar_faktur') {
    renderTukarFakturPreview(inv, target);
    modal.classList.remove('hide');
    return;
  } else if (inv.docType === 'surat_jalan') {
    renderSuratJalanPreview(inv, target);
    modal.classList.remove('hide');
    return;
  }
  
  // Get saved columns configuration or use default fallback if it's legacy data
  const cols = inv.tableColumns || [
    { id: 'partNo', label: 'Part No.', width: '10%' },
    { id: 'description', label: 'Description', width: '38%' },
    { id: 'units', label: 'Units', width: '10%' },
    { id: 'qty', label: 'Qty(F)', width: '10%' },
    { id: 'price', label: 'Price', width: '12%' }
  ];

  // Render headers dynamically
  let headerHtml = '<tr>';
  cols.forEach(col => {
    const alignmentClass = (col.id === 'qty') ? 'text-center' : (col.id === 'price') ? 'text-right' : '';
    headerHtml += `<th style="width: ${col.width};" class="${alignmentClass}">${col.label}</th>`;
  });
  headerHtml += '<th style="width: 12%;" class="text-right">Amount</th></tr>';

  // Render rows dynamically
  let totalItems = 0;
  let itemsRows = '';
  (inv.items || []).forEach(item => {
    const amt = (item.qty || 0) * (item.price || 0);
    totalItems += amt;
    
    itemsRows += '<tr>';
    cols.forEach(col => {
      const val = item[col.id] !== undefined ? item[col.id] : '';
      if (col.id === 'qty') {
        itemsRows += `<td class="text-center">${val}</td>`;
      } else if (col.id === 'price') {
        itemsRows += `<td class="text-right">${val > 0 ? formatRupiah(val) : '0'}</td>`;
      } else {
        itemsRows += `<td>${val || '&nbsp;'}</td>`;
      }
    });
    itemsRows += `<td class="text-right bold-text">${amt > 0 ? formatRupiah(amt) : '0'}</td></tr>`;
  });
  
  let discountVal = 0;
  if (inv.discount !== '-' && inv.discount !== '') {
    const parsed = parseNumber(inv.discount);
    if (!isNaN(parsed)) discountVal = parsed;
  }
  
  const subTotal = totalItems + (inv.shipping || 0) - discountVal;
  
  let labelSub = 'Sub Total';
  let valSub = subTotal;
  let labelGrand = 'Grand Total';
  let valGrand = subTotal;

  if (inv.paymentStatus === 'dp50') {
    const dpAmt = (inv.dpAmount && inv.dpAmount > 0) ? inv.dpAmount : Math.round(subTotal * 0.5);
    labelSub = 'DP 50%';
    valSub = dpAmt;
    labelGrand = 'Sisa Tagihan';
    valGrand = subTotal - dpAmt;
  } else if (inv.paymentStatus === 'dp_custom') {
    const dpAmt = inv.dpAmount || inv.dp || 0;
    labelSub = 'DP';
    valSub = dpAmt;
    labelGrand = 'Sisa Tagihan';
    valGrand = subTotal - dpAmt;
  } else if (inv.dp && inv.dp > 0) {
    labelSub = 'DP';
    valSub = inv.dp;
    labelGrand = 'Sisa Tagihan';
    valGrand = subTotal - inv.dp;
  }

  const notedHtml = inv.notes 
    ? `<div class="invoice-noted-box"><strong>${inv.notes.replace(/\n/g, '<br>')}</strong></div>`
    : '';

  target.innerHTML = `
    <!-- Main Header -->
    <div class="invoice-header">
      <div class="invoice-logo-section">
        <img src="logo.png" alt="KAP Logo" style="max-height: 55px; max-width: 180px; object-fit: contain;">
      </div>
      <div class="invoice-title-section">
        <h1>INVOICE</h1>
        <div class="po-number-box">
          <span class="label">Po No.</span>
          <span class="separator">:</span>
          <span class="value">${inv.poNo}</span>
        </div>
        <div class="invoice-date-box">
          <span class="value">Date : ${inv.date}</span>
        </div>
      </div>
    </div>

    <!-- Info Cards Grid -->
    <div class="invoice-info-grid">
      <div class="info-card-left">
        <table class="meta-table">
          <tr>
            <td width="30%">Doc. No.</td>
            <td width="5%">:</td>
            <td>${inv.docNo}</td>
          </tr>
          <tr>
            <td>Cost Center</td>
            <td>:</td>
            <td class="bold-text">${inv.costCenter || '-'}</td>
          </tr>
          <tr>
            <td>Contact us</td>
            <td>:</td>
            <td>${inv.contactUs || '-'}</td>
          </tr>
          <tr>
            <td>Delivery</td>
            <td>:</td>
            <td>${inv.delivery || '-'}</td>
          </tr>
          <tr>
            <td>Terms Info</td>
            <td>:</td>
            <td>${inv.termsInfo || '-'}</td>
          </tr>
        </table>
      </div>

      <div class="info-card-right">
        <table class="recipient-table">
          <tr>
            <td width="20%">To</td>
            <td width="5%">:</td>
            <td class="bold-text">${inv.to}</td>
          </tr>
          <tr>
            <td>Phone</td>
            <td>:</td>
            <td>${inv.phone || '-'}</td>
          </tr>
          <tr>
            <td valign="top">Alamat</td>
            <td valign="top">:</td>
            <td>${inv.address || '-'}</td>
          </tr>
        </table>
      </div>
    </div>

    <!-- Items Table -->
    <table class="invoice-items-table">
      <thead>
        ${headerHtml}
      </thead>
      <tbody>
        ${itemsRows}
      </tbody>
    </table>

    <!-- Summary Totals Section -->
    <div class="invoice-summary-wrapper">
      <div class="summary-table-container">
        <table class="invoice-summary-table">
          <tr>
            <td width="60%" class="text-right label-cell">Total</td>
            <td width="40%" class="text-right value-cell">${formatRupiah(totalItems)}</td>
          </tr>
          <tr>
            <td class="text-right label-cell">Pengiriman</td>
            <td class="text-right value-cell">${inv.shipping > 0 ? formatRupiah(inv.shipping) : '-'}</td>
          </tr>
          <tr>
            <td class="text-right label-cell">Disc</td>
            <td class="text-right value-cell">${discountVal > 0 ? formatRupiah(discountVal) : (inv.discount || '-')}</td>
          </tr>
          <tr class="double-border-top">
            <td class="text-right label-cell bold-text">${labelSub}</td>
            <td class="text-right value-cell bold-text">${formatRupiah(valSub)}</td>
          </tr>
          <tr class="thick-border-bottom">
            <td class="text-right label-cell bold-text" valign="middle">${labelGrand}</td>
            <td class="text-right value-cell bold-text grand-total-box">${formatRupiah(valGrand)}</td>
          </tr>
        </table>
      </div>
    </div>

    <!-- Bottom Noted Box -->
    ${notedHtml}
  `;
  
  modal.classList.remove('hide');
}

// Close Modal
document.getElementById('modal-btn-close').addEventListener('click', () => {
  document.getElementById('preview-modal').classList.add('hide');
});

// Close Modal on clicking backdrop
document.getElementById('preview-modal').addEventListener('click', (e) => {
  if (e.target.id === 'preview-modal') {
    document.getElementById('preview-modal').classList.add('hide');
  }
});

// ===========================================================================
// PDF GENERATION WITH STABLE CANVAS RENDERING
// ===========================================================================
function waitForNextPaint() {
  return new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

async function waitForPdfAssets(target) {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch (err) {
      console.warn('Font readiness check failed:', err);
    }
  }

  const images = Array.from(target.querySelectorAll('img'));
  await Promise.all(images.map(img => {
    img.crossOrigin = 'anonymous';
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();

    return new Promise(resolve => {
      img.onload = resolve;
      img.onerror = resolve;
    });
  }));
}

function removePdfTarget(target) {
  if (target && target.parentNode) {
    target.parentNode.removeChild(target);
  }
}

function getJsPdfConstructor() {
  if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
  if (window.jsPDF) return window.jsPDF;
  return null;
}

function isCanvasMostlyBlank(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const totalPixels = canvas.width * canvas.height;
  const sampleEvery = Math.max(1, Math.floor(totalPixels / 12000));
  let sampled = 0;
  let white = 0;

  for (let pixel = 0; pixel < totalPixels; pixel += sampleEvery) {
    const offset = pixel * 4;
    const alpha = data[offset + 3];
    if (alpha === 0) continue;

    sampled += 1;
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];

    if (red > 245 && green > 245 && blue > 245) {
      white += 1;
    } else {
      return false;
    }
  }

  return sampled > 0 && (white / sampled) > 0.995;
}

function saveCanvasToPdf(canvas, filename) {
  const JsPDF = getJsPdfConstructor();
  if (!JsPDF) {
    throw new Error('jsPDF is not available');
  }

  const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 5;
  const usableWidth = pageWidth - (margin * 2);
  const usableHeight = pageHeight - (margin * 2);
  const imgWidth = usableWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  const imgData = canvas.toDataURL('image/jpeg', 0.98);

  let position = margin;
  let heightLeft = imgHeight;

  pdf.addImage(imgData, 'JPEG', margin, position, imgWidth, imgHeight);
  heightLeft -= usableHeight;

  while (heightLeft > 0) {
    position -= usableHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'JPEG', margin, position, imgWidth, imgHeight);
    heightLeft -= usableHeight;
  }

  pdf.save(`${filename}.pdf`);
}

async function saveWithHtml2PdfFallback(target, filename, renderWidth, renderHeight) {
  if (typeof html2pdf !== 'function') {
    throw new Error('html2pdf is not available');
  }

  await html2pdf().set({
    margin: 0.2,
    filename: `${filename}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      scrollX: 0,
      scrollY: 0,
      width: renderWidth,
      height: renderHeight,
      windowWidth: renderWidth,
      windowHeight: renderHeight
    },
    jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
  }).from(target).save();
}

async function downloadPDF(element, filename) {
  if (!element) {
    showToast('Target invoice tidak ditemukan.', 'danger');
    return;
  }

  const canRenderDirectly = typeof window.html2canvas === 'function' && !!getJsPdfConstructor();
  const canUseFallback = typeof window.html2pdf === 'function';

  if (!canRenderDirectly && !canUseFallback) {
    showToast('Library PDF belum termuat. Coba refresh halaman.', 'danger');
    return;
  }

  const pdfTarget = document.createElement('div');
  pdfTarget.id = 'pdf-render-target';
  pdfTarget.className = 'invoice-paper';
  pdfTarget.innerHTML = element.innerHTML;

  pdfTarget.style.setProperty('position', 'absolute', 'important');
  pdfTarget.style.setProperty('top', '0', 'important');
  pdfTarget.style.setProperty('left', '0', 'important');
  pdfTarget.style.setProperty('z-index', '0', 'important');
  pdfTarget.style.setProperty('pointer-events', 'none', 'important');
  pdfTarget.style.setProperty('transform', 'none', 'important');
  pdfTarget.style.setProperty('transform-origin', 'top left', 'important');
  pdfTarget.style.setProperty('margin', '0', 'important');
  pdfTarget.style.setProperty('width', '794px', 'important');
  pdfTarget.style.setProperty('min-height', '1123px', 'important');
  pdfTarget.style.setProperty('box-shadow', 'none', 'important');
  pdfTarget.style.setProperty('background-color', '#ffffff', 'important');
  pdfTarget.style.setProperty('color', '#000000', 'important');

  document.body.appendChild(pdfTarget);
  showLoading(true);

  try {
    await waitForPdfAssets(pdfTarget);
    await waitForNextPaint();

    const renderWidth = Math.ceil(pdfTarget.scrollWidth || pdfTarget.offsetWidth || 794);
    const renderHeight = Math.ceil(pdfTarget.scrollHeight || pdfTarget.offsetHeight || 1123);

    if (canRenderDirectly) {
      const canvas = await window.html2canvas(pdfTarget, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        logging: false,
        backgroundColor: '#ffffff',
        scrollX: 0,
        scrollY: 0,
        width: renderWidth,
        height: renderHeight,
        windowWidth: renderWidth,
        windowHeight: renderHeight,
        onclone: (clonedDoc) => {
          const clonedTarget = clonedDoc.getElementById('pdf-render-target');
          if (!clonedTarget) return;

          clonedTarget.style.setProperty('position', 'static', 'important');
          clonedTarget.style.setProperty('transform', 'none', 'important');
          clonedTarget.style.setProperty('margin', '0', 'important');
          clonedTarget.style.setProperty('width', '794px', 'important');
          clonedTarget.style.setProperty('min-height', '1123px', 'important');
          clonedTarget.style.setProperty('box-shadow', 'none', 'important');
          clonedTarget.style.setProperty('background-color', '#ffffff', 'important');
          clonedTarget.style.setProperty('color', '#000000', 'important');
        }
      });

      if (isCanvasMostlyBlank(canvas)) {
        throw new Error('Canvas render result is blank');
      }

      saveCanvasToPdf(canvas, filename);
    } else {
      await saveWithHtml2PdfFallback(pdfTarget, filename, renderWidth, renderHeight);
    }

    showToast('PDF berhasil diunduh.');
  } catch (err) {
    console.error('PDF generation error:', err);

    try {
      const renderWidth = Math.ceil(pdfTarget.scrollWidth || pdfTarget.offsetWidth || 794);
      const renderHeight = Math.ceil(pdfTarget.scrollHeight || pdfTarget.offsetHeight || 1123);
      await saveWithHtml2PdfFallback(pdfTarget, filename, renderWidth, renderHeight);
      showToast('PDF berhasil diunduh.');
    } catch (fallbackErr) {
      console.error('PDF fallback error:', fallbackErr);
      showToast('Gagal membuat PDF. Coba refresh halaman lalu ulangi.', 'danger');
    }
  } finally {
    removePdfTarget(pdfTarget);
    showLoading(false);
  }
}

// Download PDF from Maker Workspace
document.getElementById('btn-download-pdf').addEventListener('click', () => {
  updateLivePreview();
  const poNo = document.getElementById('f-po-no').value.trim() || 'INVOICE';
  const element = document.getElementById('invoice-render-target');
  downloadPDF(element, `Invoice-${poNo.replace(/[\/\\?%*:|"<>]/g, '-')}`);
});

// Download PDF from History Modal
document.getElementById('modal-btn-download').addEventListener('click', (e) => {
  const poNo = e.currentTarget.dataset.poNo || 'INVOICE';
  const element = document.getElementById('modal-invoice-render-target');
  downloadPDF(element, `Invoice-${poNo.replace(/[\/\\?%*:|"<>]/g, '-')}`);
});

// ==========================================================================
// USER MANAGEMENT (ADMIN ONLY)
// ==========================================================================
async function loadUsers() {
  showLoading(true);
  try {
    const res = await fetch('/api/users');
    showLoading(false);
    if (res.status === 200) {
      const users = await res.json();
      renderUsersTable(users);
    } else {
      showToast('Gagal memuat daftar user.', 'danger');
    }
  } catch (err) {
    showLoading(false);
    console.error('Error loading users:', err);
    showToast('Koneksi server gagal.', 'danger');
  }
}

function renderUsersTable(users) {
  const tbody = document.getElementById('users-tbody');
  tbody.innerHTML = '';
  
  users.forEach(user => {
    const formattedDate = new Date(user.createdAt).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="bold-text">${user.username}</td>
      <td>
        <span class="role ${user.role === 'admin' ? 'bold-text' : ''}" style="color: ${user.role === 'admin' ? 'var(--warning-color)' : 'var(--text-muted)'}">
          ${user.role.toUpperCase()}
        </span>
      </td>
      <td>${formattedDate}</td>
      <td class="text-center">
        <div class="table-actions">
          <button class="btn btn-secondary btn-sm btn-change-password-user" data-id="${user.id}" data-username="${user.username}" title="Ganti Password" style="min-height: 32px; padding: 4px 8px;">
            <i class="fa-solid fa-key"></i>
          </button>
          ${user.username === 'admin' 
            ? '' 
            : `<button class="btn btn-danger btn-sm btn-delete-user" data-id="${user.id}" title="Hapus User" style="min-height: 32px; padding: 4px 8px;">
                 <i class="fa-solid fa-user-minus"></i>
               </button>`
          }
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  // Hook change password buttons
  tbody.querySelectorAll('.btn-change-password-user').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      const username = e.currentTarget.dataset.username;
      
      document.getElementById('acp-user-id').value = id;
      document.getElementById('acp-username').textContent = username;
      document.getElementById('acp-new-password').value = '';
      document.getElementById('acp-confirm-password').value = '';
      document.getElementById('admin-change-password-modal').classList.remove('hide');
    });
  });
  
  // Hook delete buttons
  tbody.querySelectorAll('.btn-delete-user').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.id;
      const confirmed = await showCustomConfirm('Hapus User', 'Apakah Anda yakin ingin menghapus user ini?', true);
      if (confirmed) {
        showLoading(true);
        try {
          const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
          showLoading(false);
          const data = await res.json();
          if (res.status === 200) {
            showToast(data.message || 'User berhasil dihapus.');
            loadUsers();
          } else {
            showToast(data.message || 'Gagal menghapus user.', 'danger');
          }
        } catch (err) {
          showLoading(false);
          console.error('Error deleting user:', err);
          showToast('Koneksi server gagal.', 'danger');
        }
      }
    });
  });
}

// User Create Form Submit
document.getElementById('btn-save-user').addEventListener('click', async (e) => {
  e.preventDefault();
  const usernameVal = document.getElementById('u-username').value.trim();
  const passwordVal = document.getElementById('u-password').value;
  const roleVal = document.getElementById('u-role').value;
  
  if (!usernameVal || !passwordVal || !roleVal) {
    showToast('Semua kolom wajib diisi.', 'danger');
    return;
  }
  
  showLoading(true);
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameVal, password: passwordVal, role: roleVal })
    });
    const data = await res.json();
    showLoading(false);
    
    if (res.status === 201) {
      showToast(data.message || 'User berhasil dibuat.');
      document.getElementById('u-username').value = '';
      document.getElementById('u-password').value = '';
      document.getElementById('u-role').value = 'user';
      loadUsers();
    } else {
      showToast(data.message || 'Gagal membuat user.', 'danger');
    }
  } catch (err) {
    showLoading(false);
    console.error('Error creating user:', err);
    showToast('Koneksi server gagal.', 'danger');
  }
});

// ==========================================================================
// MOBILE ANDROID WORKSPACE TABS SWITCHER
// ==========================================================================
const tabBtnForm = document.getElementById('tab-btn-form');
const tabBtnPreview = document.getElementById('tab-btn-preview');
const makerLayout = document.querySelector('.maker-layout');

tabBtnForm.addEventListener('click', () => {
  tabBtnForm.classList.add('active');
  tabBtnPreview.classList.remove('active');
  makerLayout.classList.remove('show-preview');
});

tabBtnPreview.addEventListener('click', () => {
  tabBtnPreview.classList.add('active');
  tabBtnForm.classList.remove('active');
  makerLayout.classList.add('show-preview');
  updateLivePreview();
});

// ==========================================================================
// CHANGE PASSWORD HANDLERS
// ==========================================================================
function openChangePasswordModal() {
  document.getElementById('cp-old-password').value = '';
  document.getElementById('cp-new-password').value = '';
  document.getElementById('cp-confirm-password').value = '';
  document.getElementById('change-password-modal').classList.remove('hide');
}

// Open from desktop sidebar
document.getElementById('btn-open-change-password').addEventListener('click', () => {
  openChangePasswordModal();
});

// Close own password modal
document.getElementById('cp-btn-cancel').addEventListener('click', () => {
  document.getElementById('change-password-modal').classList.add('hide');
});

// Submit own password change
document.getElementById('cp-btn-save').addEventListener('click', async () => {
  const oldPassword = document.getElementById('cp-old-password').value;
  const newPassword = document.getElementById('cp-new-password').value;
  const confirmPassword = document.getElementById('cp-confirm-password').value;

  if (!oldPassword || !newPassword || !confirmPassword) {
    showToast('Semua kolom wajib diisi.', 'danger');
    return;
  }

  if (newPassword !== confirmPassword) {
    showToast('Konfirmasi kata sandi baru tidak cocok.', 'danger');
    return;
  }

  showLoading(true);
  try {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPassword, newPassword })
    });
    const data = await res.json();
    showLoading(false);

    if (res.status === 200) {
      showToast(data.message || 'Kata sandi Anda berhasil diubah.');
      document.getElementById('change-password-modal').classList.add('hide');
    } else {
      showToast(data.message || 'Gagal mengubah kata sandi.', 'danger');
    }
  } catch (err) {
    showLoading(false);
    console.error('Error changing password:', err);
    showToast('Koneksi server gagal.', 'danger');
  }
});

// Admin Close Change Password Modal for other users
document.getElementById('acp-btn-cancel').addEventListener('click', () => {
  document.getElementById('admin-change-password-modal').classList.add('hide');
});

// Admin Save Change Password Modal for other users
document.getElementById('acp-btn-save').addEventListener('click', async () => {
  const id = document.getElementById('acp-user-id').value;
  const newPassword = document.getElementById('acp-new-password').value;
  const confirmPassword = document.getElementById('acp-confirm-password').value;

  if (!newPassword || !confirmPassword) {
    showToast('Semua kolom wajib diisi.', 'danger');
    return;
  }

  if (newPassword !== confirmPassword) {
    showToast('Konfirmasi kata sandi baru tidak cocok.', 'danger');
    return;
  }

  showLoading(true);
  try {
    const res = await fetch(`/api/users/${id}/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword })
    });
    const data = await res.json();
    showLoading(false);

    if (res.status === 200) {
      showToast(data.message || 'Kata sandi user berhasil diubah.');
      document.getElementById('admin-change-password-modal').classList.add('hide');
      loadUsers(); // Reload user list
    } else {
      showToast(data.message || 'Gagal mengubah kata sandi.', 'danger');
    }
  } catch (err) {
    showLoading(false);
    console.error('Error admin changing password:', err);
    showToast('Koneksi server gagal.', 'danger');
  }
});

// Close modals on clicking backdrop
document.getElementById('change-password-modal').addEventListener('click', (e) => {
  if (e.target.id === 'change-password-modal') {
    document.getElementById('change-password-modal').classList.add('hide');
  }
});
document.getElementById('admin-change-password-modal').addEventListener('click', (e) => {
  if (e.target.id === 'admin-change-password-modal') {
    document.getElementById('admin-change-password-modal').classList.add('hide');
  }
});

// ==========================================================================
// TANDA TERIMA TUKAR FAKTUR HANDLERS
// ==========================================================================
function setDefaultTfDate() {
  document.getElementById('tf-outlet').value = '';
  document.getElementById('tf-address').value = '';
  
  const now = new Date();
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const formattedDate = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  document.getElementById('tf-date').value = formattedDate;
}

function renderTfEditRows() {
  const tbody = document.getElementById('tf-edit-tbody');
  tbody.innerHTML = '';
  
  if (tfItems.length === 0) {
    tfItems.push({ invoiceInfo: '', nominal: 0, notes: '' });
  }
  
  tfItems.forEach((item, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <input type="text" class="tf-input-info" data-index="${index}" placeholder="Contoh: 06 Juni 2026 - INV/ABE/10319" value="${item.invoiceInfo || ''}">
      </td>
      <td>
        <input type="number" class="tf-input-nominal" data-index="${index}" placeholder="7140000" value="${item.nominal || ''}">
      </td>
      <td>
        <input type="text" class="tf-input-notes" data-index="${index}" placeholder="Lunas / Keterangan..." value="${item.notes || ''}">
      </td>
      <td class="text-center">
        <button type="button" class="btn btn-danger btn-sm tf-btn-delete-row" data-index="${index}" style="min-height:32px; padding:4px 8px;">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  // Hook inputs
  tbody.querySelectorAll('.tf-input-info').forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index);
      tfItems[idx].invoiceInfo = e.target.value;
      updateTfPreview();
    });
  });
  
  tbody.querySelectorAll('.tf-input-nominal').forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index);
      tfItems[idx].nominal = parseFloat(e.target.value) || 0;
      updateTfPreview();
    });
  });
  
  tbody.querySelectorAll('.tf-input-notes').forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index);
      tfItems[idx].notes = e.target.value;
      updateTfPreview();
    });
  });
  
  tbody.querySelectorAll('.tf-btn-delete-row').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(e.currentTarget.dataset.index);
      tfItems.splice(idx, 1);
      renderTfEditRows();
      updateTfPreview();
    });
  });
}

function renderTukarFakturPreview(doc, target) {
  const outlet = doc.outlet || '';
  const address = doc.address || '';
  const dateVal = doc.date || '';
  
  let totalNominal = 0;
  let rowsHtml = '';
  const minRows = 4;
  const items = doc.items || [];
  
  const totalRowsCount = Math.max(items.length, minRows);
  for (let i = 0; i < totalRowsCount; i++) {
    const item = items[i];
    const indexStr = i + 1;
    if (item && (item.invoiceInfo || item.nominal || item.notes)) {
      totalNominal += (item.nominal || 0);
      rowsHtml += `
        <tr>
          <td class="text-center">${indexStr}</td>
          <td>${item.invoiceInfo || '&nbsp;'}</td>
          <td class="text-right bold-text">${item.nominal > 0 ? formatRupiah(item.nominal) : '0'}</td>
          <td>${item.notes || '&nbsp;'}</td>
        </tr>
      `;
    } else {
      rowsHtml += `
        <tr>
          <td class="text-center">${indexStr}</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
        </tr>
      `;
    }
  }
  
  target.innerHTML = `
    <h2 style="font-family: 'Outfit', sans-serif; font-size: 20px; font-weight: 800; text-align: center; color: #111; margin-top: 10px; margin-bottom: 25px; letter-spacing: 1px;">TANDA TERIMA TUKAR FAKTUR</h2>
    
    <table class="tf-meta-table">
      <tr>
        <td style="width: 12%; font-weight: bold; color: #222;">Outlet</td>
        <td style="width: 2%; font-weight: bold; color: #222;">:</td>
        <td style="width: 50%; font-weight: bold; color: #111;">${outlet.toUpperCase()}</td>
        <td style="width: 12%; font-weight: bold; color: #222; text-align: right;">Tanggal</td>
        <td style="width: 2%; font-weight: bold; color: #222; text-align: center;">:</td>
        <td style="width: 22%; font-weight: bold; color: #111; text-align: right;">${dateVal}</td>
      </tr>
      <tr>
        <td style="font-weight: bold; color: #222; padding-top: 8px;">Alamat</td>
        <td style="font-weight: bold; color: #222; padding-top: 8px;">:</td>
        <td colspan="4" style="color: #444; line-height: 1.4; padding-top: 8px;">${address}</td>
      </tr>
    </table>
    
    <table class="tf-table">
      <thead>
        <tr>
          <th class="text-center" style="width: 8%;">No</th>
          <th style="width: 52%;">Tanggal & No. Invoice</th>
          <th class="text-right" style="width: 22%;">Nominal</th>
          <th style="width: 18%;">Keterangan</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr style="background-color: #f8f9fa;">
          <td colspan="2" class="text-center bold-text" style="font-size: 11pt;">Amount</td>
          <td class="text-right bold-text" style="font-size: 11pt; color: #111;">Rp ${formatRupiah(totalNominal)}</td>
          <td>&nbsp;</td>
        </tr>
      </tbody>
    </table>
    
    <div class="tf-signatures" style="margin-top: auto; margin-bottom: 20px;">
      <div class="tf-signature-col">
        <span>Menyerahkan,</span>
        <div class="tf-signature-line"></div>
      </div>
      <div class="tf-signature-col">
        <span>Penerima,</span>
        <div class="tf-signature-line"></div>
      </div>
    </div>
  `;
}

function updateTfPreview() {
  const doc = {
    outlet: document.getElementById('tf-outlet').value,
    address: document.getElementById('tf-address').value,
    date: document.getElementById('tf-date').value,
    items: tfItems
  };
  renderTukarFakturPreview(doc, document.getElementById('tf-render-target'));
}

// ==========================================================================
// TANDA TERIMA BARANG / SURAT JALAN HANDLERS
// ==========================================================================
function setDefaultSjDate() {
  document.getElementById('sj-no-pembayaran').value = '';
  
  const now = new Date();
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const formattedDate = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  document.getElementById('sj-date').value = formattedDate;
}

function renderSjEditRows() {
  const tbody = document.getElementById('sj-edit-tbody');
  tbody.innerHTML = '';
  
  if (sjItems.length === 0) {
    sjItems.push({ name: '', qty: 0, price: 0 });
  }
  
  sjItems.forEach((item, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <input type="text" class="sj-input-name" data-index="${index}" placeholder="Contoh: Paper Bag Take Away 10 x 20 x 28 cm" value="${item.name || ''}">
      </td>
      <td>
        <input type="number" class="sj-input-qty" data-index="${index}" placeholder="200" value="${item.qty || ''}">
      </td>
      <td>
        <input type="number" class="sj-input-price" data-index="${index}" placeholder="5250" value="${item.price || ''}">
      </td>
      <td class="text-center">
        <button type="button" class="btn btn-danger btn-sm sj-btn-delete-row" data-index="${index}" style="min-height:32px; padding:4px 8px;">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  // Hook inputs
  tbody.querySelectorAll('.sj-input-name').forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index);
      sjItems[idx].name = e.target.value;
      updateSjPreview();
    });
  });
  
  tbody.querySelectorAll('.sj-input-qty').forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index);
      sjItems[idx].qty = parseFloat(e.target.value) || 0;
      updateSjPreview();
    });
  });
  
  tbody.querySelectorAll('.sj-input-price').forEach(input => {
    input.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.index);
      sjItems[idx].price = parseFloat(e.target.value) || 0;
      updateSjPreview();
    });
  });
  
  tbody.querySelectorAll('.sj-btn-delete-row').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(e.currentTarget.dataset.index);
      sjItems.splice(idx, 1);
      renderSjEditRows();
      updateSjPreview();
    });
  });
}

function renderSuratJalanPreview(doc, target) {
  const noPembayaran = doc.noPembayaran || '';
  const dateVal = doc.date || '';
  const items = doc.items || [];
  
  let rowsHtml = '';
  const minRows = 3;
  const totalRowsCount = Math.max(items.length, minRows);
  
  for (let i = 0; i < totalRowsCount; i++) {
    const item = items[i];
    if (item && (item.name || item.qty || item.price)) {
      const formattedPrice = item.price > 0 ? formatRupiah(item.price) : '';
      rowsHtml += `
        <tr>
          <td class="text-left" style="font-weight: 500;">${item.name || '&nbsp;'}</td>
          <td class="text-center bold-text">${item.qty || '0'}</td>
          <td class="text-center bold-text">${formattedPrice}</td>
          <td class="text-center">&nbsp;</td>
        </tr>
      `;
    } else {
      rowsHtml += `
        <tr>
          <td class="text-left">&nbsp;</td>
          <td class="text-center">&nbsp;</td>
          <td class="text-center">&nbsp;</td>
          <td class="text-center">&nbsp;</td>
        </tr>
      `;
    }
  }
  
  target.innerHTML = `
    <!-- Header Section -->
    <div class="invoice-header" style="margin-bottom: 10px;">
      <div class="invoice-logo-section">
        <img src="logo.png" alt="KAP Logo" style="max-height: 55px; max-width: 180px; object-fit: contain;">
      </div>
      <div style="text-align: right; margin-top: 5px; font-size: 11pt; color: #111;">
        <div style="margin-bottom: 6px;">
          <strong style="margin-right: 15px;">No. Pembayaran</strong>
          <strong>: ${noPembayaran}</strong>
        </div>
        <div>
          <strong style="margin-right: 68px;">Tanggal</strong>
          <strong>: ${dateVal}</strong>
        </div>
      </div>
    </div>

    <!-- Title -->
    <h2 style="font-family: 'Outfit', sans-serif; font-size: 18px; font-weight: 800; text-align: center; color: #111; margin-top: 20px; margin-bottom: 25px; letter-spacing: 1.5px;">TANDA TERIMA BARANG</h2>

    <!-- Items Table -->
    <div class="sj-table-container">
      <table class="sj-table">
        <thead>
          <tr>
            <th class="text-left" style="width: 44%;">Nama Barang</th>
            <th style="width: 16%;">Jumlah</th>
            <th style="width: 20%;">Harga</th>
            <th style="width: 20%;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>

    <!-- Signatures -->
    <div class="tf-signatures" style="margin-top: auto; margin-bottom: 30px; padding: 0 50px;">
      <div class="tf-signature-col">
        <span>Tanda Terima</span>
        <div class="tf-signature-line" style="margin-top: 90px; border-bottom: none;"></div>
      </div>
      <div class="tf-signature-col">
        <span>Hormat Kami</span>
        <div class="tf-signature-line" style="margin-top: 90px; border-bottom: none;"></div>
      </div>
    </div>
  `;
}

function updateSjPreview() {
  const doc = {
    noPembayaran: document.getElementById('sj-no-pembayaran').value,
    date: document.getElementById('sj-date').value,
    items: sjItems
  };
  renderSuratJalanPreview(doc, document.getElementById('sj-render-target'));
}

// ==========================================================================
// PAGE INITIALIZATION
// ==========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  // Set default dates (empty slate)
  setDefaultDates();
  setDefaultTfDate();
  setDefaultSjDate();
  
  // Render initial items table (starts empty)
  renderEditItemsTable();
  renderTfEditRows();
  renderSjEditRows();
  
  // Hook dynamic input event delegation for forms
  document.getElementById('invoice-form').addEventListener('input', () => {
    updateLivePreview();
  });
  
  document.getElementById('tf-form').addEventListener('input', () => {
    updateTfPreview();
  });

  document.getElementById('sj-form').addEventListener('input', () => {
    updateSjPreview();
  });

  // Surat Jalan Button Listeners
  document.getElementById('sj-btn-add-row').addEventListener('click', () => {
    sjItems.push({ name: '', qty: 0, price: 0 });
    renderSjEditRows();
    updateSjPreview();
  });

  document.getElementById('sj-btn-reset').addEventListener('click', async () => {
    const confirmed = await showCustomConfirm('Reset Form', 'Apakah Anda yakin ingin mengosongkan form Surat Jalan ini?');
    if (confirmed) {
      document.getElementById('sj-form').reset();
      setDefaultSjDate();
      sjItems = [{ name: '', qty: 0, price: 0 }];
      renderSjEditRows();
      updateSjPreview();
      showToast('Form berhasil dikosongkan.');
    }
  });

  document.getElementById('sj-btn-save').addEventListener('click', async () => {
    const noPembayaran = document.getElementById('sj-no-pembayaran').value.trim();
    const dateVal = document.getElementById('sj-date').value.trim();
    
    if (!noPembayaran || !dateVal) {
      showToast('Mohon lengkapi kolom wajib (*): No. Pembayaran dan Tanggal.', 'danger');
      return;
    }
    
    const activeItems = sjItems.filter(item => item.name || item.qty || item.price);
    
    const docData = {
      docType: 'surat_jalan',
      noPembayaran,
      date: dateVal,
      items: activeItems
    };
    
    showLoading(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(docData)
      });
      const data = await res.json();
      showLoading(false);
      
      if (res.status === 201) {
        showToast(data.message || 'Surat jalan berhasil disimpan.');
        
        // Reset form and variables
        document.getElementById('sj-form').reset();
        setDefaultSjDate();
        sjItems = [];
        renderSjEditRows();
        
        window.location.hash = '#history';
      } else {
        showToast(data.message || 'Gagal menyimpan.', 'danger');
      }
    } catch (err) {
      showLoading(false);
      console.error('Error saving Surat Jalan:', err);
      showToast('Koneksi server gagal.', 'danger');
    }
  });

  document.getElementById('sj-btn-download-pdf').addEventListener('click', () => {
    const element = document.getElementById('sj-render-target');
    const noPembayaran = document.getElementById('sj-no-pembayaran').value.trim() || 'surat_jalan';
    const filename = `surat_jalan_${noPembayaran.replace(/[\/\s]+/g, '_')}`;
    downloadPDF(element, filename);
  });

  // Mobile Switcher Tabs for Surat Jalan
  const sjTabBtnForm = document.getElementById('sj-tab-btn-form');
  const sjTabBtnPreview = document.getElementById('sj-tab-btn-preview');
  const sjLayout = document.querySelector('#surat-jalan-section .maker-layout');

  if (sjTabBtnForm && sjTabBtnPreview) {
    sjTabBtnForm.addEventListener('click', () => {
      sjTabBtnForm.classList.add('active');
      sjTabBtnPreview.classList.remove('active');
      sjLayout.classList.remove('show-preview');
    });

    sjTabBtnPreview.addEventListener('click', () => {
      sjTabBtnPreview.classList.add('active');
      sjTabBtnForm.classList.remove('active');
      sjLayout.classList.add('show-preview');
      updateSjPreview();
    });
  }

  // Add Row Button Listener
  document.getElementById('tf-btn-add-row').addEventListener('click', () => {
    tfItems.push({ invoiceInfo: '', nominal: 0, notes: '' });
    renderTfEditRows();
    updateTfPreview();
  });

  // Reset Button Listener
  document.getElementById('tf-btn-reset').addEventListener('click', async () => {
    const confirmed = await showCustomConfirm('Reset Form', 'Apakah Anda yakin ingin mengosongkan seluruh form Tukar Faktur ini?');
    if (confirmed) {
      document.getElementById('tf-form').reset();
      setDefaultTfDate();
      tfItems = [{ invoiceInfo: '', nominal: 0, notes: '' }];
      renderTfEditRows();
      updateTfPreview();
      showToast('Form berhasil dikosongkan.');
    }
  });

  // Save Button Listener
  document.getElementById('tf-btn-save').addEventListener('click', async () => {
    const outlet = document.getElementById('tf-outlet').value.trim();
    const address = document.getElementById('tf-address').value.trim();
    const dateVal = document.getElementById('tf-date').value.trim();
    
    if (!outlet || !address || !dateVal) {
      showToast('Mohon lengkapi kolom wajib (*): Outlet, Alamat, dan Tanggal.', 'danger');
      return;
    }
    
    let totalNominal = 0;
    const activeItems = tfItems.filter(item => item.invoiceInfo || item.nominal || item.notes);
    activeItems.forEach(item => {
      totalNominal += (item.nominal || 0);
    });
    
    const docData = {
      docType: 'tukar_faktur',
      outlet,
      address,
      date: dateVal,
      items: activeItems,
      totalNominal
    };
    
    showLoading(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(docData)
      });
      const data = await res.json();
      showLoading(false);
      
      if (res.status === 201) {
        showToast(data.message || 'Tanda terima berhasil disimpan.');
        
        // Reset form and variables
        document.getElementById('tf-form').reset();
        setDefaultTfDate();
        tfItems = [];
        renderTfEditRows();
        
        window.location.hash = '#history';
      } else {
        showToast(data.message || 'Gagal menyimpan.', 'danger');
      }
    } catch (err) {
      showLoading(false);
      console.error('Error saving Tukar Faktur:', err);
      showToast('Koneksi server gagal.', 'danger');
    }
  });

  // Download PDF Listener
  document.getElementById('tf-btn-download-pdf').addEventListener('click', () => {
    const element = document.getElementById('tf-render-target');
    const outlet = document.getElementById('tf-outlet').value.trim() || 'outlet';
    const filename = `tukar_faktur_${outlet.replace(/\s+/g, '_')}`;
    downloadPDF(element, filename);
  });

  // Mobile Switcher Tabs
  const tfTabBtnForm = document.getElementById('tf-tab-btn-form');
  const tfTabBtnPreview = document.getElementById('tf-tab-btn-preview');
  const tfLayout = document.querySelector('#tukar-faktur-section .maker-layout');

  if (tfTabBtnForm && tfTabBtnPreview) {
    tfTabBtnForm.addEventListener('click', () => {
      tfTabBtnForm.classList.add('active');
      tfTabBtnPreview.classList.remove('active');
      tfLayout.classList.remove('show-preview');
    });

    tfTabBtnPreview.addEventListener('click', () => {
      tfTabBtnPreview.classList.add('active');
      tfTabBtnForm.classList.remove('active');
      tfLayout.classList.add('show-preview');
      updateTfPreview();
    });
  }
  
  const payStatusSelect = document.getElementById('f-payment-status');
  if (payStatusSelect) {
    payStatusSelect.addEventListener('change', (e) => {
      const customContainer = document.getElementById('f-dp-custom-container');
      if (e.target.value === 'dp_custom') {
        customContainer.classList.remove('hide');
      } else {
        customContainer.classList.add('hide');
      }
      updateLivePreview();
    });
  }

  // Check session cookie
  const authenticated = await checkAuth();
  
  if (authenticated) {
    // Run default routing
    handleRoute();
  }
});
