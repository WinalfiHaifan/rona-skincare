// Proposal T-21C. Run 30 sequential HTTP requests from a clean, local Chrome context.
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')
const os = require('node:os')
const fs = require('node:fs')

const base = 'http://127.0.0.1:8751'
const cards = [
    { id: 'A', ingredients: [1, 2], sessions: ['Pagi'] },
    { id: 'B', ingredients: [3, 4], sessions: ['Pagi', 'Siang'] },
    { id: 'C', ingredients: [5, 6], sessions: ['Malam'] },
    { id: 'D', ingredients: [7, 8], sessions: ['Siang'] },
    { id: 'E', ingredients: [9, 10], sessions: ['Pagi', 'Malam'] },
]
function systemInfo() {
    const details = {
        os: os.version(), release: os.release(), arch: os.arch(), cpu: os.cpus()[0].model.trim(),
        threads: os.cpus().length, memoryGiB: Number((os.totalmem() / 2 ** 30).toFixed(2)),
    }
    if (process.platform === 'win32') {
        details.device = execFileSync('powershell.exe', ['-NoProfile', '-Command',
            '$device = Get-CimInstance Win32_ComputerSystem; "$($device.Manufacturer) $($device.Model)"'],
            { windowsHide: true, encoding: 'utf8' }).trim()
    }
    return details
}

async function measure() {
    const device = systemInfo()
    const browser = await chromium.launch({ channel: 'chrome', headless: true })
    try {
        const page = await browser.newPage()
        const response = await page.goto(base + '/api/catalog')
        if (!response.ok()) throw Error('Katalog gagal dimuat.')
        const { csrf, ingredients, publishedCount } = await response.json()
        const sample = ingredients.filter(i => i.id <= 10).map(({ id, name }) => ({ id, name }))
        if (!csrf || sample.length !== 10) throw Error('Bahan 1 sampai 10 belum tersedia.')
        const started = new Date().toISOString()
        const results = await page.evaluate(async ({ csrf, cards }) => {
            const options = {
                method: 'POST', cache: 'no-store', body: JSON.stringify({ cards }),
                headers: { 'X-CSRF-Token': csrf, 'Content-Type': 'application/json', 'Accept': 'application/json' },
            }
            const rows = []
            for (let n = 1; n <= 30; n++) {
                const start = performance.now()
                const r = await fetch('/api/analyze', options)
                const bytes = await r.arrayBuffer()
                const end = performance.now()
                if (r.status !== 200) throw Error('Respons ke-' + n + ' berstatus ' + r.status)
                const { stats, demo } = JSON.parse(new TextDecoder().decode(bytes))
                if (demo || stats.products !== 5 || stats.mapped !== 10 || stats.raw !== 40 || stats.candidates !== 40) {
                    throw Error('Beban permintaan ke-' + n + ' tidak sesuai.')
                }
                rows.push({ duration: Number((end - start).toFixed(3)), stats })
            }
            return rows
        }, { csrf, cards })
        const { stats } = results[0]
        if (stats.published !== publishedCount || results.some(r => JSON.stringify(r.stats) !== JSON.stringify(stats))) {
            throw Error('Hasil tidak konsisten selama pengukuran.')
        }
        const durationsMs = results.map(r => r.duration)
        const sorted = [...durationsMs].sort((a, b) => a - b)
        const rank = Math.ceil(sorted.length * 0.95)
        const p95Ms = sorted[rank - 1]
        const report = {
            test: 'T-21C', started, ended: new Date().toISOString(), device,
            client: { browser: 'Google Chrome', version: browser.version(), headless: true,
                playwright: require('playwright/package.json').version, node: process.version },
            network: 'Loopback IPv4. Chrome dan server pada laptop yang sama.',
            request: 'POST ' + base + '/api/analyze',
            method: 'performance.now() sejak sebelum fetch sampai seluruh isi respons terbaca. Parsing JSON, render UI, dan GET katalog tidak dihitung.',
            command: "& '" + process.execPath + "' tests/benchmark.cjs" + (process.argv[2] ? " '" + process.argv[2] + "'" : ''),
            cards, ingredients: sample, activeCount: ingredients.length, publishedCount, stats,
            count: durationsMs.length, durationsMs, sortedMs: sorted, rank, p95Ms, minMs: sorted[0],
            maxMs: sorted.at(-1), thresholdMs: 3000, passed: p95Ms <= 3000,
        }
        const json = JSON.stringify(report, null, 2)
        if (process.argv[2]) fs.writeFileSync(process.argv[2], json + '\n')
        console.log(json)
        if (!report.passed) process.exitCode = 1
    } finally {
        await browser.close()
    }
}
measure().catch(e => { console.error(e); process.exitCode = 1 })
