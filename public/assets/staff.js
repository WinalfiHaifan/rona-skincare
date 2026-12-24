const labels = {
  draft: 'Draf', submitted: 'Diajukan', revision: 'Perlu perbaikan',
  approved: 'Disetujui', published: 'Dipublikasikan', archived: 'Diarsipkan',
}
const actions = {
  submit: 'Ajukan untuk ditelaah', review: 'Simpan keputusan',
  publish: 'Terbitkan', archive: 'Tarik dari publikasi',
}
const messages = {
  submit: 'Aturan diajukan untuk ditelaah.', review: 'Keputusan penelaahan tersimpan.',
  publish: 'Versi ini sudah digunakan pada analisis baru.', archive: 'Versi ditarik dan diarsipkan.',
}
const dateTime = new Intl.DateTimeFormat('id-ID', {dateStyle: 'medium', timeStyle: 'short'})
const when = value => dateTime.format(new Date(value))
const selected = yes => yes ? ' selected' : ''
const checked = yes => yes ? ' checked' : ''
const norm = str => str.trim().toLowerCase().replace(/\s+/g, ' ')
const tag = status => `<span class="s-tag s-${status}">${labels[status]}</span>`
const fieldError = '<div class="s-error" role="alert" hidden></div>'

// Only the mounted section and the open dialog own listeners for this route.
import {signals} from './graph.js'
export async function renderStaff(ui,pairCode) {
  const {root, api, icon, esc, toast, dialog, close, reference} = ui
  const page = document.createElement('section')
  page.className = 'staff'
  root.replaceChildren(page)
  let data, admin, names, latest
  let tab = 'versions', status = '', query = ''
  const el = selector => page.querySelector(selector)
  const title = v => `${esc(names.get(v.a))} <span class="s-plus">+</span> ${esc(names.get(v.b))}`
  const versionNo = v => `Aturan ${v.ruleId} · Versi ${v.number}`
  const conditionTags = v => {
    const conditions = v.conditions.map(c => {
      if (c.predicate === 'same') return 'Sesi sama'
      if (c.predicate === 'different') return 'Sesi berbeda'
      return `${names.get(c.role === 'A' ? v.a : v.b)} · ${c.value}`
    })
    if (!conditions.length) conditions.push('Tanpa syarat sesi')
    return conditions.map(text => `<span class="s-condition">${esc(text)}</span>`).join('')
  }
  const btn = (action, text, symbol, cls = 'secondary') =>
    `<button type="button" class="btn ${cls}" data-act="${action}">${symbol ? icon(symbol, 17) : ''}${text}</button>`
  const modal = (heading, content) => {
    const box = dialog(heading, `<div class="staff s-modal">${content}</div>`)
    box.classList.add('wide')
    const contentRoot = box.querySelector('.s-modal')
    box.addEventListener('close', () => contentRoot.remove(), {once: true})
    contentRoot.onclick = e => {
      if (e.target.closest('[data-act="cancel"]')) close()
    }
    return box
  }
  const submitRow = (label, type = '') => `${fieldError}<div class="row s-buttons">
    ${btn('cancel', 'Batal')}<button type="submit" class="btn ${type}">${label}</button>
  </div>`

  function showError(scope, error) {
    const node = scope.querySelector('.s-error')
    node.textContent = error.message || 'Permintaan tidak dapat diproses.'
    node.hidden = false
    node.scrollIntoView({block: 'nearest'})
  }

  async function run(scope, task, isLogin = false) {
    const trigger = scope.querySelector('[type="submit"]') || el('[data-act="logout"]')
    const errorBox = scope.querySelector('.s-error')
    if (errorBox) errorBox.hidden = true
    if (trigger) trigger.disabled = true
    try {
      await task()
    } catch (err) {
      if (!page.isConnected) return
      if ((!isLogin && err.status === 401) || err.status === 419) {
        close()
        try {
          await ui.refresh()
          if (ui.user) await load()
          else login('Sesi berakhir. Silakan masuk lagi.')
        } catch (error) {
          retry(error)
        }
      } else {
        showError(scope, err)
      }
    } finally {
      if (trigger) trigger.disabled = false
    }
  }

  function login(message = '') {
    if (!page.isConnected) return
    page.innerHTML = `<div class="panel s-login stack">
      <div class="s-icon">${icon('lock-keyhole', 25)}</div>
      <div><h1>Masuk staf</h1>
      <p class="muted">Gunakan akun admin atau penelaah materi untuk mengelola data Rona.</p></div>
      <form class="stack" data-login>
        <label class="field">Email<input type="email" name="email" autocomplete="username" maxlength="254" required></label>
        <label class="field">Kata sandi<input type="password" name="password" autocomplete="current-password" required></label>
        ${fieldError}<button type="submit" class="btn">Masuk ${icon('arrow-right', 17)}</button>
      </form>
    </div>`
    if (message) showError(page, new Error(message))
    el('form').onsubmit = e => {
      e.preventDefault()
      const form = e.currentTarget
      const credentials = Object.fromEntries(new FormData(form))
      run(form, async () => {
        await api('/login', credentials)
        form.reset()
        await ui.refresh()
        await load()
      }, true)
    }
  }

  function retry(err) {
    if (!page.isConnected) return
    page.innerHTML = `<div class="panel stack">${fieldError}${btn('retry', 'Coba lagi', 'refresh-cw')}</div>`
    showError(page, err)
    el('button').onclick = async () => {
      try {
        await ui.refresh()
        if (ui.user) await load()
        else login()
      } catch (error) { retry(error) }
    }
  }

  async function load() {
    if (!page.isConnected) return
    page.innerHTML = '<p class="muted" role="status">Memuat ruang staf…</p>'
    try {
      data = await api('/staff')
      admin = data.user.role === 'admin'
      tab = 'versions'
      status = admin ? '' : 'submitted'
      query = ''
      display()
    } catch (error) {
      if (error.status === 401) login()
      else retry(error)
    }
  }

  async function save(path, payload, notification, nextStatus = '') {
    data = await api(path, payload)
    if (!page.isConnected) return
    close()
    query = ''
    status = nextStatus
    display()
    toast(notification)
    // Changes to public identities and the active version count affect visitor pages.
    if (path === '/ingredients' || /\/(archive|publish)$/.test(path)) {
      try { await ui.refresh() }
      catch { toast('Perubahan tersimpan. Muat ulang untuk memperbarui katalog pengunjung.') }
    }
  }

  function display() {
    if (!page.isConnected) return
    names = new Map(data.ingredients.map(i => [i.id, i.name]))
    latest = new Map()
    for (const v of data.versions) {
      if ((latest.get(v.ruleId)?.number || 0) < v.number) latest.set(v.ruleId, v)
    }
    const pending = data.versions.filter(v => v.status === 'submitted').length
    const published = data.versions.filter(v => v.status === 'published').length
    const active = data.ingredients.filter(i => i.active).length
    const editingRules = tab === 'versions'
    const tabs = [
      ['versions', admin ? 'Aturan kombinasi' : 'Penelaahan', 'git-branch'],
      ['ingredients', 'Katalog bahan', 'flask-conical'],
    ]
    const filters = editingRules ? Object.entries(labels) : [['active', 'Aktif'], ['inactive', 'Nonaktif']]
    page.innerHTML = `<div class="s-head">
      <div><div class="s-identity">${icon('shield-check', 17)} ${esc(data.user.name)}</div>
        <h1>${admin ? 'Ruang pengelola' : 'Ruang telaah'}</h1>
        <p class="muted">${active} bahan aktif di katalog · ${pending} versi menunggu telaah · ${published} aturan terbit</p>
      </div>
      <div class="row">${admin?'<a class="btn" href="#kelola">Produk & statistik</a>':''}${btn('staff-reload', 'Segarkan', 'refresh-cw')}${btn('logout', 'Keluar', 'log-out')}</div>
    </div>
    ${fieldError}
    <div class="s-rail">
      <div class="s-tabs">${tabs.map(([id, label, symbol]) => `<button type="button" data-tab="${id}"
        aria-pressed="${id === tab}">${icon(symbol, 17)}${label}</button>`).join('')}</div>
      ${admin ? btn('add', editingRules ? 'Buat aturan' : 'Tambah bahan', 'plus', '') : ''}
    </div>
    <div class="s-filters">
      <label class="s-search">${icon('search', 18)}
        <input type="search" aria-label="Cari ${editingRules ? 'aturan' : 'bahan'}" value="${esc(query)}"
          placeholder="${editingRules ? 'Cari bahan, nomor aturan, atau temuan' : 'Cari nama bahan atau sinonim'}">
      </label>
      <select aria-label="Saring status" data-filter>
        <option value="">Semua status</option>
        ${filters.map(([id, label]) => `<option value="${id}"${selected(status === id)}>${label}</option>`).join('')}
      </select>
    </div>
    <div class="s-count muted" aria-live="polite"></div>
    <div data-list></div>`
    el('input[type=search]').oninput = e => { query = e.target.value; list() }
    el('[data-filter]').onchange = e => { status = e.target.value; list() }
    el('.s-head').onclick = e => {
      const act = e.target.closest('button')?.dataset.act
      if (act === 'logout') run(page, async () => {
        await api('/logout', {})
        data = names = latest = null
        login()
        await ui.refresh()
        toast('Anda telah keluar.')
      })
      if (act === 'staff-reload') run(page, async () => {
        data = await api('/staff')
        admin = data.user.role === 'admin'
        display()
      })
    }
    el('.s-rail').onclick = e => {
      const button = e.target.closest('button')
      if (!button) return
      if (button.dataset.tab) {
        tab = button.dataset.tab
        status = !admin && tab === 'versions' ? 'submitted' : ''
        query = ''
        display()
        el(`[data-tab="${tab}"]`).focus()
      } else if (admin) editingRules ? versionEditor() : ingredientEditor()
    }
    el('[data-list]').onclick = e => {
      const button = e.target.closest('[data-act]')
      if (!button) return
      const id = Number(button.closest('[data-id]')?.dataset.id)
      const act = button.dataset.act
      if (act === 'reset') {
        query = status = ''
        display()
      } else if (tab === 'ingredients') {
        const item = data.ingredients.find(i => i.id === id)
        if (act === 'edit' && admin) ingredientEditor(item)
        else ingredientDetail(item)
      } else {
        const v = data.versions.find(v => v.id === id)
        if (admin && (act === 'edit' || act === 'copy')) versionEditor(v, act === 'copy')
        else versionDetail(v, act)
      }
    }
    list()
  }

  function list() {
    const rules = tab === 'versions'
    const hits = (rules ? data.versions : data.ingredients).filter(row => {
      const state = rules ? row.status : row.active ? 'active' : 'inactive'
      if (status && status !== state) return false
      const text = rules ? [versionNo(row), names.get(row.a), names.get(row.b), row.finding]
        : [row.name, ...row.aliases]
      return norm(text.join(' ')).includes(norm(query))
    })
    el('.s-count').textContent = `${hits.length} ${rules ? 'versi aturan' : 'bahan'} ditampilkan`
    if (!hits.length) {
      const pending = !admin && status === 'submitted' && !query
      const filtering = status || query
      el('[data-list]').innerHTML = `<div class="panel s-empty">
        <div class="s-icon">${icon(pending ? 'circle-check' : 'files', 25)}</div>
        <h2>${pending ? 'Belum ada pengajuan baru' : filtering ? 'Tidak ada hasil' : rules ? 'Belum ada aturan' : 'Belum ada bahan'}</h2>
        ${filtering ? btn('reset', rules ? 'Lihat semua versi' : 'Lihat semua bahan') :
          admin ? `<p class="muted">${rules ? 'Pilih Buat aturan untuk menyusun draf pertama.' : 'Gunakan Tambah bahan untuk mengisi katalog.'}</p>` : ''}
      </div>`
      return
    }
    if (rules) {
      el('[data-list]').innerHTML = `<div class="stack">${hits.map(versionCard).join('')}</div>`
    } else {
      hits.sort((a, b) => a.name.localeCompare(b.name, 'id'))
      el('[data-list]').innerHTML = `<div class="panel s-catalog">${hits.map(i => `
        <article class="s-item" data-id="${i.id}">
          <div><h3>${esc(i.name)} ${i.active ? '' : '<span class="s-tag">Nonaktif</span>'}</h3>
            <p class="muted">${esc(i.aliases.join(', ')) || 'Tanpa sinonim'}</p></div>
          <div class="row">${btn('detail', 'Sumber', 'book-open') }${admin ? btn('edit', 'Ubah', 'pencil') : ''}</div>
        </article>`).join('')}</div>`
    }
  }

  function versionCard(v) {
    const isLatest = latest.get(v.ruleId).id === v.id
    const controls = [btn('detail', 'Rincian', 'history')]
    if (admin) {
      if (v.status === 'draft') controls.push(btn('edit', 'Ubah draf', 'pencil'), btn('submit', 'Ajukan', 'send', ''))
      if (isLatest && !['submitted', 'draft'].includes(v.status)) controls.push(btn('copy', 'Buat revisi', 'copy-plus'))
      if (isLatest && v.status === 'approved') controls.push(btn('publish', 'Terbitkan', 'check', ''))
      if (v.status === 'published') controls.push(btn('archive', 'Tarik', 'archive', 'danger'))
    } else if (v.status === 'submitted') {
      controls.push(btn('review', 'Telaah', 'clipboard-check', ''))
    }
    return `<article class="panel s-rule" data-id="${v.id}">
      <div class="row s-meta">${tag(v.status)} <span>${versionNo(v)}</span>
        <span class="s-source-count">${icon('book-open', 15)} ${v.references.length} rujukan</span>
      </div>
      <h2>${title(v)}</h2>
      <div class="s-tags">${conditionTags(v)}</div>
      <p class="s-excerpt">${esc(v.finding) || 'Temuan belum diisi.'}</p>
      <div class="s-rule-footer">
        <span class="muted">${esc(v.author)} · ${when(v.history.at(-1).time)}</span>
        <div class="row">${controls.join('')}</div>
      </div>
    </article>`
  }

  function input(label, name, value, options = '') {
    return `<label class="field">${label}<input name="${name}" value="${esc(value ?? '')}" ${options}></label>`
  }

  function area(label, name, value, options = '') {
    return `<label class="field">${label}<textarea rows="3" name="${name}" maxlength="5000" ${options}>${esc(value ?? '')}</textarea></label>`
  }

  function sourceFields(ref = {}, article = false) {
    return `<fieldset class="s-ref stack">
      <legend>${article ? 'Rujukan' : 'Sumber identitas'}</legend>
      ${input('Judul sumber', 'title', ref.title, 'maxlength="500"' + (article ? '' : ' required'))}
      ${input('Penulis atau lembaga', 'authors', ref.authors, 'maxlength="2000"')}
      <div class="s-print">
        ${input('Terbitan', 'publisher', ref.publisher, 'maxlength="255"')}
        ${input('Tahun', 'year', ref.year, `type="number" min="1000" max="${new Date().getFullYear() + 1}"`)}
      </div>
      <p class="muted">Cantumkan URL atau DOI agar sumber dapat ditelusuri.</p>
      ${input('URL', 'url', ref.url, 'type="url" maxlength="2048" placeholder="https://…"')}
      ${input('DOI', 'doi', ref.doi, 'maxlength="255" placeholder="10.…"')}
      ${article ? `${input('Lokasi bukti', 'location', ref.location, 'maxlength="255" placeholder="Bagian, halaman, atau tabel"')}
        ${area('Catatan bukti (opsional)', 'note', ref.note, 'placeholder="Ringkas metode, batas studi, atau bukti yang berbeda."')}
        ${btn('remove', 'Hapus rujukan', 'trash-2')}` : ''}
    </fieldset>`
  }

  function readSource(group) {
    return Object.fromEntries([...group.querySelectorAll('[name]')].map(i => [i.name, i.value.trim()]))
  }

  function ingredientEditor(i) {
    const box = modal(i ? 'Ubah bahan' : 'Tambah bahan', `<form class="stack" data-ingredient>
      ${input('Nama baku (INCI)', 'name', i?.name, 'required maxlength="160"')}
      ${area('Sinonim terverifikasi', 'aliases', i?.aliases.join('\n'), 'placeholder="Satu istilah per baris"')}
      <label class="s-check"><input type="checkbox" name="active" ${checked(i?.active ?? true)}>Aktif di katalog pengunjung</label>
      <p class="muted">Nama dan sinonim harus merujuk ke satu identitas. Untuk bahan yang berbeda, buat entri baru.</p>
      ${sourceFields(i?.source)}
      ${submitRow('Simpan bahan')}
    </form>`)
    box.querySelector('form[data-ingredient]').onsubmit = e => {
      e.preventDefault()
      const form = e.currentTarget
      const fields = new FormData(form)
      const payload = {
        id: i?.id, name: fields.get('name').trim(), active: fields.has('active'),
        aliases: fields.get('aliases').split(/\r?\n/).map(t => t.trim()).filter(Boolean),
        source: readSource(form.querySelector('fieldset')),
      }
      run(form, () => save('/ingredients', payload, 'Perubahan katalog tersimpan.'))
    }
  }

  function ingredientDetail(i) {
    modal('Sumber identitas', `<div class="stack">
      <h2>${esc(i.name)}</h2>
      <p>${i.aliases.length ? `Sinonim terverifikasi meliputi ${esc(i.aliases.join(', '))}.` : 'Belum ada sinonim terverifikasi.'}</p>
      <div class="s-citation">${reference(i.source)}</div>
    </div>`)
  }

  function ingredientSelect(role, id, locked) {
    const options = data.ingredients.filter(i => i.active || i.id === id)
      .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    return `<label class="field">Bahan ${role}
      <select name="${role.toLowerCase()}" required ${locked ? 'disabled' : ''}>
        <option value="">Pilih bahan</option>
        ${options.map(i => `<option value="${i.id}"${selected(i.id === id)}>${esc(i.name)}${i.active ? '' : ' (nonaktif)'}</option>`).join('')}
      </select></label>`
  }

  function versionEditor(v, copy = false) {
    const locked = copy || v?.number > 1
    const conditions = v?.conditions || []
    const relation = conditions.find(c => c.predicate !== 'session')?.predicate
    const roleSessions = ['A', 'B'].map(role => `<fieldset class="s-sessions">
      <legend>Sesi wajib bahan ${role}</legend>
      <div class="row">${['Pagi', 'Siang', 'Malam'].map(time => `<label class="s-check">
        <input type="checkbox" name="${role}" value="${time}"${checked(conditions.some(c => c.role === role && c.value === time))}>${time}
      </label>`).join('')}</div>
    </fieldset>`).join('')
    const box = modal(copy ? 'Buat revisi' : v ? 'Ubah draf' : 'Buat aturan', `<form class="stack" data-version>
      ${v ? `<p class="muted">${copy ? 'Berdasarkan ' : ''}${versionNo(v)}</p>` : ''}
      <div class="s-duo">${ingredientSelect('A', v?.a, locked)}${ingredientSelect('B', v?.b, locked)}</div>
      <label class="field">Hubungan sesi
        <select name="relation">
          <option value="">Tidak disyaratkan</option>
          <option value="same"${selected(relation === 'same')}>Sesi sama</option>
          <option value="different"${selected(relation === 'different')}>Sesi berbeda</option>
        </select>
      </label>
      <div class="s-duo">${roleSessions}</div>
      <p class="muted">Kosongkan sesi bila tidak disyaratkan. Semua syarat yang dipilih harus terpenuhi.</p>
      <label class="field">Kategori temuan<select name="signal">${['info','supported','caution','avoid'].map(k=>`<option value="${k}" ${v?.signal===k?'selected':''}>${signals[k]}</option>`).join('')}</select><small>Harus sesuai bukti, batas pemakaian dan persetujuan penelaah untuk versi ini.</small></label>
      ${area('Temuan', 'finding', v?.finding, 'placeholder="Apa yang dapat dibuktikan saat syarat terpenuhi?"')}
      ${area('Batas penerapan', 'limits', v?.limits, 'placeholder="Apa yang tidak dapat disimpulkan dari data ini?"')}
      <p class="muted">Draf boleh belum lengkap. Sebelum diajukan, isi temuan, batas penerapan dan minimal satu rujukan lengkap dengan lokasi bukti.</p>
      <div data-refs class="stack">${(v?.references.length ? v.references : [{}]).map(r => sourceFields(r, true)).join('')}</div>
      ${btn('append', 'Tambah rujukan', 'plus')}
      ${submitRow('Simpan draf')}
    </form>`)
    const form = box.querySelector('form[data-version]')
    const list = form.querySelector('[data-refs]')
    const append = form.querySelector('[data-act=append]')
    function renumber() {
      const groups = [...list.querySelectorAll('.s-ref')]
      groups.forEach((g, i) => { g.querySelector('legend').textContent = `Rujukan ${i + 1}` })
      append.disabled = groups.length >= 20
    }
    renumber()
    append.onclick = () => {
      list.insertAdjacentHTML('beforeend', sourceFields({}, true))
      renumber()
      list.lastElementChild.querySelector('input').focus()
    }
    list.onclick = e => {
      const remove = e.target.closest('[data-act=remove]')
      if (!remove) return
      remove.closest('fieldset').remove()
      renumber()
      append.focus()
    }
    form.onsubmit = e => {
      e.preventDefault()
      const fields = new FormData(form)
      const payload = {
        ...(copy ? {previousId: v.id} : {id: v?.id}),
        a: Number(form.elements.a.value), b: Number(form.elements.b.value),
        signal: fields.get('signal'), finding: fields.get('finding').trim(), limits: fields.get('limits').trim(),
        conditions: fields.get('relation') ? [{predicate: fields.get('relation')}] : [],
        references: [...list.querySelectorAll('.s-ref')].map(readSource).filter(r => Object.values(r).some(Boolean)),
      }
      for (const role of ['A', 'B']) {
        for (const value of fields.getAll(role)) payload.conditions.push({predicate: 'session', role, value})
      }
      run(form, () => save('/versions', payload, 'Draf disimpan.'))
    }
  }

  function versionDetail(v, act) {
    const reviewing = act === 'review'
    const previous = data.versions.find(item => item.id === v.previousId)
    const published = data.versions.find(item => item.ruleId === v.ruleId && item.status === 'published')
    const previousNote = previous?.history.find(h => h.to === 'revision')
    const notices = {
      submit: 'Setelah diajukan, isi versi ini dikunci. Koreksi berikutnya harus dibuat melalui revisi.',
      review: 'Periksa peran bahan, kondisi, bukti, dan batas penerapan. Keputusan hanya dapat dicatat satu kali.',
      publish: published ? `Versi ${published.number} akan diarsipkan saat versi ini diterbitkan.` : 'Versi ini akan digunakan dalam analisis pengunjung.',
      archive: 'Analisis baru tidak akan memakai versi ini. Arsip lama di peramban tetap utuh.',
    }
    const box = modal(reviewing ? 'Telaah aturan' : actions[act] || 'Rincian aturan', `<div class="stack ${reviewing ? 's-review' : ''}">
      <div class="stack">
      <div class="s-focus">
        <div class="row s-meta">${tag(v.status)} ${versionNo(v)} ${previous ? `· Revisi dari versi ${previous.number}` : ''}</div>
        <h2>${title(v)}</h2>
        <div class="s-tags">${conditionTags(v)}</div>
      </div>
      ${previousNote ? `<div class="s-notice"><strong>Catatan revisi sebelumnya</strong><p>${esc(previousNote.reason)}</p></div>` : ''}
      <section><h3>Temuan · ${signals[v.signal]||signals.info}</h3><p class="s-text">${esc(v.finding) || 'Belum diisi.'}</p></section>
      <section><h3>Batas penerapan</h3><p class="s-text">${esc(v.limits) || 'Belum diisi.'}</p></section>
      <section><h3>Rujukan dan bukti</h3>
        ${v.references.map(ref => `<div class="s-citation">${reference(ref)}</div>`).join('') || '<p>Belum ada rujukan.</p>'}
      </section>
      <details class="s-log" ${act === 'detail' ? 'open' : ''}>
        <summary>Riwayat status (${v.history.length})</summary>
        <ol>${v.history.map(h => `<li><div class="row">${tag(h.to)} <span class="muted">${esc(h.actor)} · ${when(h.time)}</span></div>
          <p class="s-text">${esc(h.reason)}</p></li>`).join('')}</ol>
      </details>
      </div>
      ${notices[act] ? `<form data-transition class="stack">
        <p class="s-notice">${notices[act]}</p>
        ${reviewing ? `<label class="field">Keputusan
          <select name="decision" required>
            <option value="">Pilih keputusan</option><option value="approved">Disetujui</option>
            <option value="revision">Perlu perbaikan</option>
          </select></label>` : ''}
        ${reviewing || act === 'archive' ? area(reviewing ? 'Alasan keputusan' : 'Alasan penarikan', 'reason', '', 'required') : ''}
        ${submitRow(actions[act], act === 'archive' ? 'danger' : '')}
      </form>` : ''}
    </div>`)
    const form = box.querySelector('[data-transition]')
    if (form) form.onsubmit = e => {
      e.preventDefault()
      const payload = Object.fromEntries(new FormData(form))
      run(form, () => save(`/versions/${v.id}/${act}`, payload, messages[act],
        reviewing && data.versions.filter(r => r.status === 'submitted').length > 1 ? 'submitted' : ''))
    }
  }

  if (ui.user) {
    await load()
    if (admin && page.isConnected && /^\d+-\d+$/.test(pairCode||'')) {
      const [a,b]=pairCode.split('-').map(Number)
      if(a!==b && [a,b].every(id=>data.ingredients.some(i=>i.id===id&&i.active))){
        versionEditor()
        const form=document.querySelector('form[data-version]')
        form.elements.a.value=String(a)
        form.elements.b.value=String(b)
      }
    }
  }
  else login()
}

