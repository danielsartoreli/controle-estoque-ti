export const parseDateString = (dateStr) => {
  if (!dateStr) return new Date(0);
  
  // Se já for DD/MM/YYYY (com ou sem hora)
  if (dateStr.includes("/")) {
    const [datePart, timePart] = dateStr.split(" ");
    const [day, month, year] = datePart.split("/");
    const [hour, min] = (timePart || "00:00").split(":");
    return new Date(year, month - 1, day, hour, min);
  }
  
  // Se for YYYY-MM-DD
  return new Date(dateStr);
};

export const formatDateBR = (dateStr, fallbackDateTimeStr) => {
  if (!dateStr) return "-";
  
  const hasTime = dateStr.includes(":");

  // Se já for no formato brasileiro (DD/MM/YYYY)
  if (dateStr.includes("/")) {
    if (!hasTime && fallbackDateTimeStr) {
      const fallback = new Date(fallbackDateTimeStr);
      if (!isNaN(fallback.getTime())) {
        return `${dateStr} ${fallback.toLocaleTimeString("pt-BR", { hour: '2-digit', minute: '2-digit' })}`;
      }
    }
    return dateStr;
  }
  
  // Se for YYYY-MM-DD
  const parts = dateStr.split("-");
  if (parts.length >= 3) {
    const year = parts[0];
    const month = parts[1];
    
    // Pode ter "T14:30:00" ou apenas o dia
    const dayParts = parts[2].split("T");
    const day = dayParts[0].substring(0, 2); 
    
    let formatted = `${day}/${month}/${year}`;
    
    if (hasTime && dayParts[1]) {
      const time = dayParts[1].substring(0, 5); // HH:mm
      formatted += ` ${time}`;
    } else if (!hasTime && fallbackDateTimeStr) {
      const fallback = new Date(fallbackDateTimeStr);
      if (!isNaN(fallback.getTime())) {
        formatted += ` ${fallback.toLocaleTimeString("pt-BR", { hour: '2-digit', minute: '2-digit' })}`;
      }
    }
    return formatted;
  }
  
  return dateStr;
};
