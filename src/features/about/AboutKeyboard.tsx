import type { FakeAboutKeyboardInfo } from "../../test/fakeAppModel";

export interface AboutKeyboardProps {
  readonly info: FakeAboutKeyboardInfo;
}

export function AboutKeyboard({ info }: AboutKeyboardProps) {
  return (
    <section aria-labelledby="about-keyboard-title" className="about-keyboard">
      <h2 id="about-keyboard-title">{info.title}</h2>
      <pre>{info.text}</pre>
    </section>
  );
}
