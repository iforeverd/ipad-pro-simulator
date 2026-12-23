// Glass-note geometry, normalised from the measured 904 x 1017 reference card.
// The default note width is 604 layout points, so every reference-pixel token
// is multiplied by 604 / 904. Right/bottom controls stay anchored to the
// bottom-right edge when a note is resized; composite.glsl mirrors these values.
export const GLASS_NOTE_WIDTH=604
export const GLASS_NOTE_HEIGHT=764
export const GLASS_SCALE=GLASS_NOTE_WIDTH/904
export const GLASS_SHEET_RADIUS=66*GLASS_SCALE
export const GLASS_COMPOSE_RADIUS=46.5*GLASS_SCALE
// Top-row controls, measured from the same 904 x 1017 card and scaled by width.
export const GLASS_TRAFFIC_X=89*GLASS_SCALE
export const GLASS_TRAFFIC_Y=67*GLASS_SCALE
export const GLASS_TRAFFIC_RADIUS=24*GLASS_SCALE
export const GLASS_TRAFFIC_SPAN=19*GLASS_SCALE
export const GLASS_UNDO_X=598.5*GLASS_SCALE
export const GLASS_UNDO_Y=67.5*GLASS_SCALE
export const GLASS_ROUND_RADIUS=46.5*GLASS_SCALE
export const GLASS_SHARE_X=776.65*GLASS_SCALE
export const GLASS_SHARE_Y=67.45*GLASS_SCALE
export const GLASS_SHARE_RADIUS=46.95*GLASS_SCALE
export const GLASS_SHARE_SPAN=59.2*GLASS_SCALE
// Bottom controls use the reference's right/bottom gap when the taller sheet is resized.
export const GLASS_DOCK_X=193.1*GLASS_SCALE
export const GLASS_DOCK_Y=GLASS_NOTE_HEIGHT-(1017-949.5)*GLASS_SCALE
export const GLASS_DOCK_RADIUS=46.75*GLASS_SCALE
export const GLASS_DOCK_SPAN=124.85*GLASS_SCALE
// Reference: right/bottom margin 21.5 px, radius 46.5 px, same centre for the arc.
export const GLASS_COMPOSE_INSET=(21.5+46.5)*GLASS_SCALE
export const GLASS_COMPOSE_X=GLASS_NOTE_WIDTH-GLASS_COMPOSE_INSET
export const GLASS_COMPOSE_Y=GLASS_NOTE_HEIGHT-GLASS_COMPOSE_INSET
export const GLASS_GRIP_RADIUS=55.1*GLASS_SCALE
export const GLASS_GRIP_HALF_WIDTH=9.2/2*GLASS_SCALE
export const GLASS_GRIP_START=13.1*Math.PI/180
export const GLASS_GRIP_END=77.2*Math.PI/180
// Reference icon container: 48 px box, centred 2 px right of the button centre.
export const GLASS_ICON_SIZE=48*GLASS_SCALE
export const GLASS_ICON_X=GLASS_COMPOSE_X+2*GLASS_SCALE-GLASS_ICON_SIZE/2
export const GLASS_ICON_Y=GLASS_COMPOSE_Y-GLASS_ICON_SIZE/2
// Other visible button artwork, placed from the reference's measured ink bounds.
export const GLASS_DOT_DIAMETER=18*GLASS_SCALE
export const GLASS_DOTS=[[44.8991,46.2354],[59.1973,45.9681],[73.5624,46.2354]]
export const GLASS_BACK_ICON=[126.5,33.25,13,23]
export const GLASS_UNDO_ICON=[384.85,31.403,29.398,28.73]
export const GLASS_SHARE_ICON=[466.363,26.726,28.062,34.743]
export const GLASS_MORE_ICON=[542.397,41.358,29.532,7.35]
export const GLASS_DOCK_CHECK_ICON=[32.739,703.199,34.743,32.071]
export const GLASS_DOCK_PAPERCLIP_ICON=[116.257,701.863,29.398,34.075]
export const GLASS_DOCK_MARKUP_ICON=[193.761,702.531,32.071,32.739]
// Quick notes keep their separate compact style.
export const QUICK_SHEET_RADIUS=52
export const sheetRadius=quick=>quick?QUICK_SHEET_RADIUS:GLASS_SHEET_RADIUS
