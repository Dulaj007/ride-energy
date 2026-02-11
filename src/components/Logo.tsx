/** The RIDE wordmark, traced from the can. Uses the current text colour. */
export default function Logo({ className, title }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox="0 0 1060 346" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path fill="currentColor" fillRule="evenodd" d="M0 3Q20 18 21 52L21 343L108 343L108 240L140 238Q155 237 161 252L185 320Q194 343 216 343L284 343L246 246Q242 236 251 228Q279 208 279 175L279 75Q279 3 213 3ZM107 67L107 171L166 171Q193 171 193 140L193 94Q193 67 163 67ZM424 3L424 343L339 343L339 52Q338 18 317 3ZM468 3Q492 18 493 52L493 343L678 343Q753 343 753 272L753 78Q753 3 678 3ZM580 67L580 280L652 280Q666 280 666 266L666 80Q666 67 654 67ZM1056 3L1021 58Q1013 69 1000 69L903 69L903 135L1031 135L993 193Q985 204 972 204L903 204L903 277L1058 277L1015 343L815 343L815 52Q814 18 790 3Z" />
    </svg>
  );
}
