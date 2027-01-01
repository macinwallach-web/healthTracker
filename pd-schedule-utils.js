function localDateValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

export function findScheduledSolution(schedules, date) {
  const dateKey = localDateValue(date);
  const activeSchedule = schedules
    .filter(schedule =>
      typeof schedule.effective_from === "string"
      && schedule.effective_from <= dateKey
      && (!schedule.effective_to || schedule.effective_to >= dateKey)
      && Array.isArray(schedule.exchanges)
    )
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0];
  if (!activeSchedule) return "";

  const treatmentMinute = date.getHours() * 60 + date.getMinutes();
  const exchanges = activeSchedule.exchanges.filter(exchange =>
    typeof exchange.time === "string"
    && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(exchange.time)
    && typeof exchange.solution === "string"
    && exchange.solution.trim()
  );
  exchanges.sort((a, b) => {
    const minutesA = Number(a.time.slice(0, 2)) * 60 + Number(a.time.slice(3, 5));
    const minutesB = Number(b.time.slice(0, 2)) * 60 + Number(b.time.slice(3, 5));
    const distanceA = Math.abs(minutesA - treatmentMinute);
    const distanceB = Math.abs(minutesB - treatmentMinute);
    return Math.min(distanceA, 1440 - distanceA) - Math.min(distanceB, 1440 - distanceB);
  });
  return exchanges[0]?.solution.trim() ?? "";
}
