import { useState, type FormEvent } from 'react'
import { Button } from '../components/ui/Button'
import { FileUploadField } from '../components/ui/FileUploadField'
import { uploadFile, postMethod, FrappeApiError } from '../lib/frappeClient'
import { useLesseesForUtility } from '../lib/queries'
import type { UtilityType } from '../lib/types'

const utilities: UtilityType[] = ['Electricity', 'Water', 'Internet']

export function OfficerUploadReading() {
  const [utilityType, setUtilityType] = useState<UtilityType>('Electricity')
  const { data: lessees, isLoading: loadingLessees } = useLesseesForUtility(utilityType)

  const [lessee, setLessee] = useState('')
  const [readingValue, setReadingValue] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!photo) {
      setError('Please attach a photo of the meter.')
      return
    }
    setError(null)
    setSuccess(false)
    setSubmitting(true)
    try {
      const uploaded = await uploadFile(photo)
      await postMethod('lease_management.api.submit_utility_reading', {
        lessee,
        utility_type: utilityType,
        reading_value: Number(readingValue),
        meter_photo: uploaded.file_url,
      })
      setSuccess(true)
      setLessee('')
      setReadingValue('')
      setPhoto(null)
    } catch (err) {
      setError(err instanceof FrappeApiError ? err.message : 'Could not submit reading. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-lg font-semibold text-brand-navy">Upload Utility Reading</h1>
      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-gray-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Utility Type</label>
          <select
            value={utilityType}
            onChange={(e) => {
              setUtilityType(e.target.value as UtilityType)
              setLessee('')
            }}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
          >
            {utilities.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Lessee</label>
          <select
            value={lessee}
            onChange={(e) => setLessee(e.target.value)}
            required
            disabled={loadingLessees}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
          >
            <option value="" disabled>
              {loadingLessees ? 'Loading…' : `Select a lessee with ${utilityType.toLowerCase()}`}
            </option>
            {(lessees ?? []).map((l) => (
              <option key={l.name} value={l.name}>
                {l.lessee} — {l.property_name ?? l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Current Reading</label>
          <input
            type="number"
            step="0.01"
            value={readingValue}
            onChange={(e) => setReadingValue(e.target.value)}
            required
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
          />
        </div>
        <FileUploadField label="Meter Photo" onChange={setPhoto} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {success && <p className="text-sm text-emerald-600">Reading submitted successfully.</p>}
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? 'Submitting…' : 'Submit Reading'}
        </Button>
      </form>
    </div>
  )
}
