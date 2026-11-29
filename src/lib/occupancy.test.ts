import { describe, expect, it } from "vitest";
import { currentOccupancy, matchesStayStatus } from "./occupancy";

describe("actual hotel occupancy", () => {
  it("counts two occupied rooms and six guests, ignoring reservations and completed stays", () => {
    expect(currentOccupancy([
      {room_id:"1",party_size:2,status:"checked_in"},
      {room_id:"2",party_size:4,status:"checked_in"},
      {room_id:"3",party_size:5,status:"reserved"},
      {room_id:"4",party_size:3,status:"checked_out"},
    ])).toEqual({occupiedRooms:2,residentGuests:6});
  });
  it("removes early checkouts from active results without deleting history", () => {
    const stay = {room_id:"1",party_size:2,status:"checked_out"};
    expect(currentOccupancy([stay])).toEqual({occupiedRooms:0,residentGuests:0});
    expect(matchesStayStatus(stay.status,"active")).toBe(false);
    expect(matchesStayStatus(stay.status,"all")).toBe(true);
    expect(matchesStayStatus(stay.status,"checked_out")).toBe(true);
    expect(matchesStayStatus("reserved","active")).toBe(true);
  });
});
