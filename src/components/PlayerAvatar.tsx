import React from 'react';

interface PlayerAvatarProps {
  avatar: string;
  alive?: boolean;
  size?: number;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatar,
  alive = true,
  size = 28
}) => {
  const parsed = Number(avatar);
  const charIdx = Number.isInteger(parsed) && parsed >= 0 && parsed < 25 ? parsed : 0;
  const row = Math.floor(charIdx / 5);
  const pairCol = charIdx % 5;
  const col = pairCol * 2 + (alive ? 0 : 1);

  const posX = (col / 9) * 100;
  const posY = (row / 4) * 100;

  return (
    <span
      className={!alive ? 'ghost-float' : undefined}
      aria-hidden="true"
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        flexShrink: 0,
        backgroundImage: 'url(/characters.png)',
        backgroundSize: '1000% 500%',
        backgroundPosition: `${posX}% ${posY}%`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
        verticalAlign: 'middle'
      }}
    />
  );
};
