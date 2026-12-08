import type { AcceptedHouseInvitation, HouseDetail } from './houseApi';

export function houseFromAcceptedInvitation({ invitation, membership }: AcceptedHouseInvitation): HouseDetail {
  return {
    house: { houseId: invitation.houseId, houseName: invitation.houseName, status: 'ACTIVE' },
    membership,
  };
}

export function selectHouseContext(
  houses: HouseDetail[],
  previousHouseId: number | null,
  confirmedHouse?: HouseDetail,
): { houses: HouseDetail[]; current: HouseDetail | null } {
  const targetId = confirmedHouse?.house.houseId ?? previousHouseId;
  const listedHouse = houses.find(({ house }) => house.houseId === targetId);
  if (listedHouse) return { houses, current: listedHouse };
  if (confirmedHouse) return { houses: [confirmedHouse, ...houses], current: confirmedHouse };
  return { houses, current: houses[0] ?? null };
}
