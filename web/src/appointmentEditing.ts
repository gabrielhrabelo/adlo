export function localAppointmentDateTime(value: string) {
  const date = new Date(value)
  const pad = (part: number) => String(part).padStart(2, '0')
  return { date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`, time: `${pad(date.getHours())}:${pad(date.getMinutes())}` }
}

export function appointmentWasRescheduled(original: string, date: string, time: string) {
  const initial = localAppointmentDateTime(original)
  return initial.date !== date || initial.time !== time
}
