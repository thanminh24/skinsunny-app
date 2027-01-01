interface InitialAvatarProps {
  name: string;
}

/** Shows the first letter of a given name in a circle. */
export function InitialAvatar({ name }: InitialAvatarProps) {
  const givenName = name.split(" ").at(-1) ?? name;
  return (
    <div
      aria-hidden="true"
      className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-[#FFE8E8] font-bold text-[#C24E4E]"
    >
      {givenName.charAt(0)}
    </div>
  );
}
