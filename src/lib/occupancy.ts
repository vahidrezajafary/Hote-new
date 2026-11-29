type Occupant = { room_id: string; party_size: number; status: string };

// Arrival dates and login accounts are not proof that a guest is in the hotel.
export function currentOccupancy(stays: Occupant[]) {
  const current = stays.filter(stay => stay.status === "checked_in");
  return {
    occupiedRooms: new Set(current.map(stay => stay.room_id)).size,
    residentGuests: current.reduce((total, stay) => total + stay.party_size, 0),
  };
}

export function matchesStayStatus(status: string, filter: string) {
  return filter === "active" ? status === "reserved" || status === "checked_in"
    : filter === "all" || status === filter;
}
