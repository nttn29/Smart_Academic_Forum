export default function DtuLogo({ size = 38 }) {
  return (
    <img
      src="/dtu-forum-logo.png"
      alt="Logo DTU Academic Forum"
      width={size}
      height={size}
      className="dtu-logo-svg"
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        display: 'block',
      }}
    />
  );
}
