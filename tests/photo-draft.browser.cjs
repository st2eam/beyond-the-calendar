// With Playwright and its Chromium installed, start Vite on port 4178, then run:
// node --test tests/photo-draft.browser.cjs
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { chromium } = require('playwright')

const app = new URL(process.env.DIARY_TEST_URL || 'http://127.0.0.1:4178/')
assert.ok(['127.0.0.1', 'localhost'].includes(app.hostname), 'Use an isolated local app')
const dayA = '2026-12-04'
const dayB = '2026-12-03'

async function withDiary(run, startingPhotos = 0) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE })
  try {
    const page = await browser.newPage({ timezoneId: 'UTC', serviceWorkers: 'block' })
    page.setDefaultTimeout(5000)
    await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'))
    // Initialize only this temporary browser profile; never read a real diary.
    const fixture = new URL('/__test_diary_fixture__', app)
    await page.route(fixture.href, (route) => route.fulfill({ body: '<!doctype html><title>Fixture</title>', contentType: 'text/html' }))
    await page.goto(fixture.href)
    const png = await page.evaluate(async ({ dayA, dayB, startingPhotos }) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 2
      const png = canvas.toDataURL()
      const record = (date, note, photos = []) => ({
        id: date, date, note, photos, mood: '', tags: [], people: [], location: '',
        important: false, updatedAt: Date.now(), version: 1,
      })
      await new Promise((resolve, reject) => {
        const open = indexedDB.open('beyond-the-calendar', 1)
        open.onerror = () => reject(open.error)
        open.onupgradeneeded = () => open.result.createObjectStore('app')
        open.onsuccess = () => {
          const tx = open.result.transaction('app', 'readwrite')
          tx.oncomplete = () => { open.result.close(); resolve() }
          tx.onerror = () => reject(tx.error)
          tx.objectStore('app').put({
            birthDate: '2001-01-01', chapters: [], importantDays: [],
            records: {
              [dayA]: record(dayA, 'A 的记录', Array(startingPhotos).fill(png)),
              [dayB]: record(dayB, 'B 的记录'),
            },
          }, 'snapshot')
        }
      })
      return png.split(',')[1]
    }, { dayA, dayB, startingPhotos })

    // Hold actual image decoding until after the next user action.
    await page.addInitScript(() => {
      window.pendingPhotos = []
      window.completedPhotos = 0
      const decode = window.createImageBitmap.bind(window)
      window.createImageBitmap = (...args) => new Promise((resolve) => window.pendingPhotos.push(resolve))
        .then(() => decode(...args))
      const toDataURL = HTMLCanvasElement.prototype.toDataURL
      HTMLCanvasElement.prototype.toDataURL = function (...args) {
        if (args[0] === 'image/jpeg') window.completedPhotos++
        return toDataURL.apply(this, args)
      }
    })
    await page.goto(app.href)
    await page.getByRole('button', { name: '日期列表', exact: true }).click()
    await page.getByRole('checkbox', { name: '显示节假日' }).click()
    const note = page.getByRole('textbox', { name: '这一天的记录' })
    const photos = page.getByRole('img', { name: '日点照片' })
    const add = async (count = 1) => page.getByLabel('添加照片', { exact: true }).setInputFiles(
      Array.from({ length: count }, (_, i) => ({ name: `photo-${i}.png`, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })),
    )
    const release = async (count) => {
      await page.waitForFunction((count) => window.pendingPhotos.length === count, count)
      await page.evaluate(() => window.pendingPhotos.splice(0).forEach((resume) => resume()))
      await page.waitForFunction((count) => window.completedPhotos === count, count)
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    }
    const select = (name) => page.locator('.accessible-list').getByRole('button', { name, exact: true }).click()
    const waitForNote = (value) => page.waitForFunction(
      (value) => document.querySelector('#day-point textarea')?.value === value, value,
    )
    const save = async () => {
      await page.getByRole('button', { name: '保存这一天', exact: true }).click()
      await page.getByRole('status').filter({ hasText: '这一天已经留下' }).waitFor()
    }
    await run({ page, note, photos, add, release, select, save, waitForNote })
  } finally {
    await browser.close()
  }
}

test('a pending photo from A does not replace the existing record on B', () => withDiary(async ({ page, note, photos, add, release, select, save, waitForNote }) => {
  await add()
  await select('12-03')
  await waitForNote('B 的记录')
  await release(1)
  assert.equal(await note.inputValue(), 'B 的记录')
  assert.equal(await photos.count(), 0)
  await save()
  await page.reload()
  await page.getByRole('button', { name: '日期列表', exact: true }).click()
  await page.getByRole('checkbox', { name: '显示节假日' }).click()
  await select('12-03')
  await waitForNote('B 的记录')
  assert.equal(await page.locator('#day-point time').getAttribute('datetime'), dayB)
  assert.equal(await photos.count(), 0)
}))

test('a return visit to A does not pick up a photo from the earlier draft', () => withDiary(async ({ note, photos, add, release, select, waitForNote }) => {
  await add()
  await select('12-03')
  await select('今天')
  await waitForNote('A 的记录')
  await note.fill('A 的新草稿')
  await release(1)
  assert.equal(await note.inputValue(), 'A 的新草稿')
  assert.equal(await photos.count(), 0)
}))

test('overlapping batches preserve edits to the current draft and stop at nine photos', () => withDiary(async ({ page, note, photos, add, release, save }) => {
  await add(2)
  await add(2)
  await note.fill('处理照片期间写下的新内容')
  await release(4)
  assert.equal(await note.inputValue(), '处理照片期间写下的新内容')
  assert.equal(await photos.count(), 9)
  await save()
  await page.reload()
  await photos.nth(8).waitFor()
  assert.equal(await photos.count(), 9)
  assert.equal(await note.inputValue(), '处理照片期间写下的新内容')
}, 7))
