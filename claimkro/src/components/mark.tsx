/**
 * The ClaimKro mark, inlined so the fill can follow the page. Two drawings: the
 * simple one below 48px, where the fine gaps of the full mark close up, and the
 * full one above. The drawing carries its own clear space, so it never sits in a
 * tile, a circle or a box.
 */
export function Mark({ size = 26 }: { size?: number }) {
  const small = size < 48;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', flex: '0 0 auto' }}
    >
      <path
        fill="var(--g-accent)"
        d={
          small
            ? 'M72 160H168V288H72ZM344 160H440V288H344ZM232 96H280V416H232ZM64 320H208V376H64ZM304 320H448V376H304Z'
            : 'M64 320H272V376H80Q64 376 64 360ZM352 320H448V360Q448 376 432 376H352ZM80 168Q80 152 96 152H144V288H80ZM176 200Q176 184 192 184H256V288H176ZM368 152H416Q432 152 432 168V288H368ZM296 96Q296 88 304 88H320Q328 88 328 96V416Q328 424 320 424H304Q296 424 296 416Z'
        }
      />
    </svg>
  );
}

/** The mark and the name together, at the gap the handoff asks for. */
export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <Mark size={size} />
      <span>
        Claim<span style={{ color: 'var(--g-accent)' }}>Kro</span>
      </span>
    </span>
  );
}
