// Native apps never need the phone frame; see phone-frame.web.ts.
export function shouldFramePhone() {
  return false;
}
export function mountPhoneFrame() {}
