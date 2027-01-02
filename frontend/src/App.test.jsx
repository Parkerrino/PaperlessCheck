// @vitest-environment jsdom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'

const list = { id: 1, title: 'Arbeitsbeginn', description: 'Vorbereitung', created_at: '2026-11-01T12:00:00Z', items: [
  { id: 2, title: 'Werkzeug prüfen', completed: false, order_index: 1 }
] }
const sortableLists = [
  { id: 1, title: 'Alpha', description: 'Teamaufgaben', created_at: '2026-11-03T12:00:00Z', items: [] },
  { id: 2, title: 'Bravo', description: 'Andere Aufgaben', created_at: '2026-11-01T12:00:00Z', items: [] },
  { id: 3, title: 'Charlie', description: 'Teamaufgaben', created_at: '2026-11-02T12:00:00Z', items: [] }
]
const ok = data => Promise.resolve({ ok: true, json: async () => data })

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => ok([list])))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function ready() {
  render(<App />)
  await screen.findByRole('button', { name: /Arbeitsbeginn.*Aufgaben erledigt/ })
}

function visibleChecklistTitles() {
  return [...document.querySelectorAll('.checklist-title-btn span:first-child')]
    .map(element => element.textContent)
}

describe('Deutsche Oberfläche und sichere Bedienung', () => {
  it('zeigt standardmäßig die neuesten Checklisten und wechselt die Sortierung', async () => {
    fetch.mockImplementation(() => ok(sortableLists))
    render(<App />)
    await screen.findByRole('button', { name: /Alpha.*Aufgaben erledigt/ })

    const sortSelect = screen.getByLabelText('Sortieren nach')
    expect(sortSelect.value).toBe('created_at-desc')
    expect(visibleChecklistTitles()).toEqual(['Alpha', 'Charlie', 'Bravo'])

    fireEvent.change(sortSelect, { target: { value: 'created_at-asc' } })
    expect(visibleChecklistTitles()).toEqual(['Bravo', 'Charlie', 'Alpha'])
    fireEvent.change(sortSelect, { target: { value: 'title-asc' } })
    expect(visibleChecklistTitles()).toEqual(['Alpha', 'Bravo', 'Charlie'])
  })

  it('kombiniert die Suche mit der ausgewählten Sortierung und zeigt null Treffer', async () => {
    fetch.mockImplementation(() => ok(sortableLists))
    render(<App />)
    await screen.findByRole('button', { name: /Alpha.*Aufgaben erledigt/ })

    fireEvent.change(screen.getByLabelText('Sortieren nach'), {
      target: { value: 'title-desc' }
    })
    fireEvent.change(screen.getByLabelText('Checklisten durchsuchen'), {
      target: { value: 'Teamaufgaben' }
    })
    expect(visibleChecklistTitles()).toEqual(['Charlie', 'Alpha'])

    fireEvent.change(screen.getByLabelText('Checklisten durchsuchen'), {
      target: { value: 'nicht vorhanden' }
    })
    expect(screen.getByText(/Keine passenden Checklisten gefunden/)).toBeTruthy()
    expect(screen.getByLabelText('Sortieren nach').value).toBe('title-desc')
  })

  it('behält die Sortierung nach einer Datenaktualisierung bei', async () => {
    fetch.mockImplementation(() => ok(sortableLists))
    render(<App />)
    await screen.findByRole('button', { name: /Alpha.*Aufgaben erledigt/ })
    fireEvent.change(screen.getByLabelText('Sortieren nach'), {
      target: { value: 'title-desc' }
    })

    fireEvent.click(screen.getByRole('button', { name: 'Aktualisieren' }))
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect(screen.getByLabelText('Sortieren nach').value).toBe('title-desc')
    expect(visibleChecklistTitles()).toEqual(['Charlie', 'Bravo', 'Alpha'])
  })

  it('unterscheidet fehlgeschlagenes Laden von einer leeren Sammlung', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    render(<App />)
    expect((await screen.findByRole('alert')).textContent).toContain('konnten nicht geladen werden')
    expect(screen.queryByText(/Noch keine Checklisten vorhanden/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Aktualisieren' }))
    await screen.findByRole('button', { name: /Arbeitsbeginn.*Aufgaben erledigt/ })
  })

  it('setzt die Suche zurück und stellt den Fokus wieder her', async () => {
    await ready()
    fireEvent.change(screen.getByLabelText('Checklisten durchsuchen'), { target: { value: 'unbekannt' } })
    expect(screen.getByText(/Keine passenden Checklisten/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Suche zurücksetzen' }))
    expect(screen.getByLabelText('Checklisten durchsuchen').value).toBe('')
    expect(document.activeElement).toBe(screen.getByLabelText('Checklisten durchsuchen'))
  })

  it('sendet beim Abbrechen der Löschbestätigung keinen DELETE', async () => {
    await ready()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    fireEvent.click(screen.getByRole('button', { name: 'Checkliste „Arbeitsbeginn“ löschen' }))
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Alle zugehörigen Aufgaben'))
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('behält die Checkliste bei einem fehlgeschlagenen DELETE', async () => {
    await ready()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fetch.mockResolvedValueOnce({ ok: false })
    fireEvent.click(screen.getByRole('button', { name: 'Checkliste „Arbeitsbeginn“ löschen' }))
    await screen.findByRole('alert')
    expect(screen.getByRole('button', { name: 'Checkliste „Arbeitsbeginn“ löschen' })).toBeTruthy()
  })

  it('entfernt eine bestätigte Checkliste nach erfolgreichem DELETE', async () => {
    await ready()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fetch.mockImplementationOnce(() => ok({ message: 'deleted' }))
    fireEvent.click(screen.getByRole('button', { name: 'Checkliste „Arbeitsbeginn“ löschen' }))
    await screen.findByText('Die Checkliste „Arbeitsbeginn“ wurde gelöscht.')
    expect(screen.queryByRole('button', { name: 'Checkliste „Arbeitsbeginn“ löschen' })).toBeNull()
    expect(fetch.mock.calls[1][1].method).toBe('DELETE')
  })

  it('sendet bei wiederholtem Absenden nur einen POST und behält Eingaben bei Fehlern', async () => {
    await ready()
    let rejectRequest
    fetch.mockImplementationOnce(() => new Promise((resolve, reject) => { rejectRequest = reject }))
    const title = screen.getByLabelText('Titel der Checkliste')
    fireEvent.change(title, { target: { value: 'Neue Liste' } })
    const form = title.closest('form')
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { name: 'Wird angelegt …' }).disabled).toBe(true)
    rejectRequest(new TypeError('Failed to fetch'))
    await screen.findByRole('alert')
    expect(title.value).toBe('Neue Liste')
    expect(screen.getByRole('button', { name: 'Checkliste anlegen' }).disabled).toBe(false)
  })

  it('öffnet eine neu angelegte Checkliste und setzt Suchfilter zurück', async () => {
    await ready()
    fireEvent.change(screen.getByLabelText('Checklisten durchsuchen'), { target: { value: 'Vorbereitung' } })
    fireEvent.change(screen.getByLabelText('Titel der Checkliste'), { target: { value: '  Feierabend  ' } })
    fetch.mockImplementationOnce(() => ok({ id: 3, title: 'Feierabend', description: '' }))
    fireEvent.click(screen.getByRole('button', { name: 'Checkliste anlegen' }))
    await screen.findByRole('heading', { name: 'Feierabend' })
    expect(screen.getByLabelText('Checklisten durchsuchen').value).toBe('')
    expect(JSON.parse(fetch.mock.calls[1][1].body).title).toBe('Feierabend')
    expect(screen.getByRole('progressbar').value).toBe(0)
  })

  it('aktualisiert Aufgabenstatus und Fortschritt erst nach erfolgreicher Antwort', async () => {
    await ready()
    fetch.mockImplementationOnce(() => ok(list))
    fireEvent.click(screen.getByRole('button', { name: /Arbeitsbeginn.*Aufgaben erledigt/ }))
    const checkbox = await screen.findByRole('checkbox', { name: 'Werkzeug prüfen' })
    let resolveRequest
    fetch.mockImplementationOnce(() => new Promise(resolve => { resolveRequest = resolve }))
    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(false)
    resolveRequest({ ok: true, json: async () => ({ ...list.items[0], completed: true }) })
    await waitFor(() => expect(checkbox.checked).toBe(true))
    expect(screen.getByRole('progressbar').value).toBe(1)
  })
}) // Ende der bisherigen Tests

describe('Checklisten-Export', () => {
  let createObjectURL
  let revokeObjectURL
  let downloadClick
  let downloadedLink

  beforeEach(() => {
    createObjectURL = vi.fn(() => 'blob:paperless-export')
    revokeObjectURL = vi.fn()

    const OriginalURL = globalThis.URL
    class TestURL extends OriginalURL {}
    TestURL.createObjectURL = createObjectURL
    TestURL.revokeObjectURL = revokeObjectURL
    vi.stubGlobal('URL', TestURL)

    downloadedLink = null
    downloadClick = vi.spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function () {
        downloadedLink = this
      })
  })

  afterEach(() => {
    if (vi.isFakeTimers()) {
      vi.runOnlyPendingTimers()
      vi.useRealTimers()
    }
  })

  async function prepareExport(initialLists = [list]) {
    fetch.mockImplementationOnce(() => ok(initialLists))
    render(<App />)

    const button = screen.getByRole('button', {
      name: 'Alle Checklisten exportieren'
    })
    await waitFor(() => expect(button.disabled).toBe(false))

    vi.useFakeTimers()
    return button
  }

  it('lädt vollständige Exportdaten trotz aktivem Suchfilter herunter', async () => {
    const button = await prepareExport()
    const payload = {
      format_version: 1,
      checklists: [{
        title: 'Ölprüfung',
        description: 'Grüße aus Hamburg',
        items: [{
          title: 'Ölstand prüfen',
          order_index: 1,
          completed: true
        }]
      }]
    }
    const blobSpy = vi.spyOn(globalThis, 'Blob')

    fireEvent.change(screen.getByLabelText('Checklisten durchsuchen'), {
      target: { value: 'kein Treffer' }
    })
    fetch.mockImplementationOnce(() => ok(payload))

    await act(async () => {
      fireEvent.click(button)
    })

    expect(fetch.mock.calls[1][0]).toMatch(/\/checklists\/export$/)
    expect(fetch.mock.calls[1][1].credentials).toBe('include')
    expect(blobSpy).toHaveBeenCalledWith(
      [JSON.stringify(payload, null, 2)],
      { type: 'application/json;charset=utf-8' }
    )
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(downloadClick).toHaveBeenCalledTimes(1)
    expect(downloadedLink.download).toBe('paperlesscheck-export.json')
    expect(downloadedLink.getAttribute('href')).toBe('blob:paperless-export')
    expect(downloadedLink.isConnected).toBe(false)
    expect(screen.getByText('Der Download wurde gestartet.')).toBeTruthy()

    act(() => vi.advanceTimersByTime(1000))
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:paperless-export')
  })

  it('zeigt bei einem Serverfehler eine Meldung und startet keinen Download', async () => {
    const button = await prepareExport()
    fetch.mockResolvedValueOnce({ ok: false, status: 500 })

    await act(async () => {
      fireEvent.click(button)
    })

    expect(screen.getByRole('alert').textContent)
      .toContain('konnten nicht exportiert werden')
    expect(createObjectURL).not.toHaveBeenCalled()
    expect(downloadClick).not.toHaveBeenCalled()
    expect(button.disabled).toBe(false)
  })

  it('verhindert einen zweiten Export während einer laufenden Anfrage', async () => {
    const button = await prepareExport()
    let resolveExport
    fetch.mockImplementationOnce(() => new Promise(resolve => {
      resolveExport = resolve
    }))

    fireEvent.click(button)
    fireEvent.click(button)

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(button.disabled).toBe(true)
    expect(downloadClick).not.toHaveBeenCalled()

    await act(async () => {
      resolveExport({
        ok: true,
        status: 200,
        json: async () => ({ format_version: 1, checklists: [] })
      })
    })

    expect(downloadClick).toHaveBeenCalledTimes(1)
    expect(button.disabled).toBe(false)
  })

  it('exportiert auch eine leere Sammlung', async () => {
    const button = await prepareExport([])
    const payload = { format_version: 1, checklists: [] }
    const blobSpy = vi.spyOn(globalThis, 'Blob')
    fetch.mockImplementationOnce(() => ok(payload))

    await act(async () => {
      fireEvent.click(button)
    })

    expect(blobSpy).toHaveBeenCalledWith(
      [JSON.stringify(payload, null, 2)],
      { type: 'application/json;charset=utf-8' }
    )
    expect(downloadClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})