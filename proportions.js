import { standing } from "./standing.js";
// Estimated standing heights in centimetres, including the hair silhouette.
// The camera and stride both follow the scale of the complete skeleton.
export const heights = {
  Anas: 167,
  Saqlain: 172,
  Saqib: 173,
  Khurram: 177,
  Ali: 181,
  Sami: 182,
};
export function fitStudent(actor, name) {
  // Raw mesh bounds describe a T-pose. In a relaxed stance the bent
  // knees, head pitch and hair change the standing height by up to 2 cm.
  const scale = heights[name] / (100 * standing[name]);
  actor.scale.setScalar(scale);
  actor.userData.friendName = name;
  actor.userData.customOutfit = true;
  actor.userData.bodyScale = scale;
  return scale;
}
