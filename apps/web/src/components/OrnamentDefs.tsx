export function OrnamentDefs() {
  return (
    <div
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: SVG }}
    />
  );
}

const SVG = `<svg class="frame-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gilt-branch" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#c08e42" />
          <stop offset=".55" stop-color="#8a5f26" />
          <stop offset="1" stop-color="#5c3c18" />
        </linearGradient>
        <linearGradient id="leaf-olive" x1=".1" y1="0" x2=".75" y2="1">
          <stop offset="0" stop-color="#c6b46b" />
          <stop offset=".45" stop-color="#8a7f38" />
          <stop offset="1" stop-color="#4f4b1e" />
        </linearGradient>
        <linearGradient id="leaf-gilt" x1=".1" y1="0" x2=".75" y2="1">
          <stop offset="0" stop-color="#e6c684" />
          <stop offset=".5" stop-color="#b17f34" />
          <stop offset="1" stop-color="#6b4719" />
        </linearGradient>
        <radialGradient id="bloom-rose" cx=".38" cy=".3">
          <stop offset="0" stop-color="#d9ac6b" />
          <stop offset=".3" stop-color="#a8674a" />
          <stop offset="1" stop-color="#5f2c20" />
        </radialGradient>
        <radialGradient id="berry-wine" cx=".35" cy=".3">
          <stop offset="0" stop-color="#c07b4a" />
          <stop offset=".45" stop-color="#8a4030" />
          <stop offset="1" stop-color="#4b241b" />
        </radialGradient>

        <g id="orn-leaf">
          <path class="orn-stalk" d="M0 1C2 0 3 0 5-1" />
          <path class="orn-leaf-body" d="M5-1C11-11 25-15 38-7 31 4 15 8 5-1Z" />
          <path
            class="orn-leaf-vein"
            d="M6-1C15-3 27-6 36-7M10-4c1-2.5 3-4.5 5-6M16-5.4c1-2.5 3-4.5 5-6M22-6.4c1-2.2 3-4 5-5.2M11 1.6c1 2.2 2.5 3.6 4.5 4.6M17 1.4c1 2.2 2.5 3.6 4.5 4.4M23 .6c1 2 2.5 3.2 4.5 4"
          />
        </g>

        <g id="orn-leaf-gilt">
          <path class="orn-stalk" d="M0 1C2 0 3 0 5-1" />
          <path class="orn-leaf-body orn-leaf-body--gilt" d="M5-1C11-11 25-15 38-7 31 4 15 8 5-1Z" />
          <path
            class="orn-leaf-vein"
            d="M6-1C15-3 27-6 36-7M12-4.6c1-2.5 3-4.5 5-6M19-5.8c1-2.4 3-4.2 5-5.6M13 1.8c1 2.2 2.5 3.6 4.5 4.6M20 1.4c1 2 2.5 3.4 4.5 4.2"
          />
        </g>

        <g id="orn-leaflet">
          <path class="orn-stalk" d="M0 1C1.5 0 2.5 0 4-.5" />
          <path class="orn-leaf-body" d="M4-.5C7-7 15-9 21-3 15 5 7 5 4-.5Z" />
          <path class="orn-leaf-vein" d="M5-.5C10-2 16-3 19-3M9-2.6l2-3.2M14-3.4l2-3M10 1.4l1.6 2.8M15 1l1.6 2.6" />
        </g>

        <g id="orn-bud">
          <path class="orn-stalk" d="M0 1C1.5.4 2.5-.2 3.5-1" />
          <path class="orn-leaf-body orn-leaf-body--gilt" d="M3.5-1C4-7 7-12 12-14 14-8 11-2 3.5-1Z" />
          <path class="orn-leaf-vein" d="M5-2C7-5 9-9 10-12" />
        </g>

        <g id="orn-bloom">
          <g class="orn-petal">
            <path d="M0 0C-5-6-6-14 0-18 6-14 5-6 0 0Z" />
            <path d="M0 0C-5-6-6-14 0-18 6-14 5-6 0 0Z" transform="rotate(72)" />
            <path d="M0 0C-5-6-6-14 0-18 6-14 5-6 0 0Z" transform="rotate(144)" />
            <path d="M0 0C-5-6-6-14 0-18 6-14 5-6 0 0Z" transform="rotate(216)" />
            <path d="M0 0C-5-6-6-14 0-18 6-14 5-6 0 0Z" transform="rotate(288)" />
          </g>
          <g class="orn-petal-crease">
            <path d="M0-5C-1.4-9-1.4-12.5 0-15.5" />
            <path d="M0-5C-1.4-9-1.4-12.5 0-15.5" transform="rotate(72)" />
            <path d="M0-5C-1.4-9-1.4-12.5 0-15.5" transform="rotate(144)" />
            <path d="M0-5C-1.4-9-1.4-12.5 0-15.5" transform="rotate(216)" />
            <path d="M0-5C-1.4-9-1.4-12.5 0-15.5" transform="rotate(288)" />
          </g>
          <circle class="orn-bloom-core" r="4" />
          <circle class="orn-bloom-pip" cy="-1.7" r=".9" />
          <circle class="orn-bloom-pip" cx="1.6" cy="0.9" r=".9" />
          <circle class="orn-bloom-pip" cx="-1.6" cy="0.9" r=".9" />
        </g>

        <g id="orn-berries">
          <path class="orn-tendril" d="M0 0C4 1 7 3 9 6M0 0C5-1 10-2 13-1M0 0C3-2 5-5 6-8" />
          <circle class="orn-berry" cx="11" cy="8" r="3.7" />
          <circle class="orn-berry" cx="15.5" cy="-1.5" r="3.5" />
          <circle class="orn-berry" cx="7" cy="-10" r="3" />
          <circle class="orn-berry-shine" cx="9.8" cy="6.8" r="1" />
          <circle class="orn-berry-shine" cx="14.3" cy="-2.7" r="1" />
        </g>

        <g id="orn-spray-leaf">
          <use href="#orn-leaf" transform="rotate(-30) scale(.54)" />
          <use href="#orn-leaf" transform="rotate(26) scale(.48)" />
          <use href="#orn-leaflet" transform="rotate(-4) scale(.64)" />
          <use href="#orn-leaf-gilt" transform="rotate(-70) scale(.44)" />
          <use href="#orn-bud" transform="rotate(78) scale(.62)" />
        </g>

        <g id="orn-spray-berry">
          <use href="#orn-leaflet" transform="rotate(54) scale(.62)" />
          <use href="#orn-leaflet" transform="rotate(-66) scale(.54)" />
          <use href="#orn-berries" transform="rotate(-8) scale(.74)" />
        </g>

        <g id="orn-spray-bloom">
          <use href="#orn-leaf" transform="rotate(-122) scale(.5)" />
          <use href="#orn-leaf" transform="rotate(122) scale(.5)" />
          <use href="#orn-leaflet" transform="rotate(-56) scale(.6)" />
          <use href="#orn-leaflet" transform="rotate(56) scale(.6)" />
          <use href="#orn-bloom" transform="scale(.84)" />
        </g>

        <g id="orn-corner">
          <path class="orn-rule" d="M19 120V44C19 30 30 19 44 19H120" />
          <path class="orn-rule orn-rule--thin" d="M28.6 120V52C28.6 41 41 28.6 52 28.6H120" />
          <path class="orn-branch" d="M36 120V62C36 48 48 36 62 36H120" />

          <use href="#orn-leaf" transform="translate(36 114) rotate(-16) scale(.6)" />
          <use href="#orn-leaflet" transform="translate(36 102) rotate(28) scale(.72)" />
          <use href="#orn-leaf-gilt" transform="translate(36 90) rotate(-18) scale(.56)" />
          <use href="#orn-leaf" transform="translate(36 78) rotate(22) scale(.56)" />

          <use href="#orn-leaf" transform="translate(114 36) rotate(106) scale(.6)" />
          <use href="#orn-leaflet" transform="translate(102 36) rotate(62) scale(.72)" />
          <use href="#orn-leaf-gilt" transform="translate(90 36) rotate(108) scale(.56)" />
          <use href="#orn-leaf" transform="translate(78 36) rotate(68) scale(.56)" />

          <path class="orn-branch orn-branch--fine" d="M45 54C48 66 48 74 48 84M54 45C66 48 74 48 84 48" />
          <path class="orn-tendril" d="M55 55c15 4 18 17 8 21-9 3-15-5-9-10" />
          <use href="#orn-leaf" transform="translate(44 56) rotate(62) scale(.7)" />
          <use href="#orn-leaf" transform="translate(56 44) rotate(28) scale(.7)" />
          <use href="#orn-leaflet" transform="translate(49 65) rotate(78) scale(.64)" />
          <use href="#orn-leaflet" transform="translate(65 49) rotate(12) scale(.64)" />
          <use href="#orn-berries" transform="translate(48 84) rotate(58) scale(.72)" />
          <use href="#orn-berries" transform="translate(84 48) rotate(-32) scale(.72)" />
          <use href="#orn-bloom" transform="translate(46 46) rotate(45) scale(.9)" />
        </g>

        <path id="orn-vine-h" class="orn-branch" d="M0 36C28 36 42 48 85 48 128 48 142 36 170 36" />

        <path
          id="orn-vine-v"
          class="orn-branch"
          d="M36 0C36 24.4 46 48.9 46 73.33 46 97.8 36 122.2 36 146.67 36 171.1 46 195.6 46 220 46 244.4 36 268.9 36 293.33 36 317.8 46 342.2 46 366.67 46 391.1 36 415.6 36 440"
        />
      </defs>
    </svg>`;
