export function shouldShowUpdateBanner(needRefresh: boolean, dismissed: boolean): boolean {
  return needRefresh && !dismissed;
}
