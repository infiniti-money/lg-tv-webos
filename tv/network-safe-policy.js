'use strict';
// Offline-testable, conservative policy; never changes network settings.
function knownProtectedForeground(id) {
  if (typeof id !== 'string' || !id.trim() || /^unknown$/i.test(id.trim())) return false;
  return /(?:^|[.])(?:connectionwizard|miracast|networksettings|network|settings|settingsservice|systemsettings|setupwizard|initialsetup)(?:[.]|$)/i.test(id.trim());
}
function protectedForeground(id) {
  return typeof id !== 'string' || !id.trim() || /^unknown$/i.test(id.trim()) || knownProtectedForeground(id);
}
function parseTechnologies(output) {
  var block=String(output).split('/net/connman/technology/wifi')[1];
  if (!block) return null;
  block=block.split(/\n\/net\/connman\/technology\//)[0];
  var p=/^\s*Powered\s*=\s*(True|False)\s*$/m.exec(block), c=/^\s*Connected\s*=\s*(True|False)\s*$/m.exec(block);
  if (!p || !c) return null;
  return {powered:p[1]==='True',connected:c[1]==='True'};
}
// Offline or intentionally disabled Wi-Fi is not an activation failure.
function degraded(baseline,current) {
  if (!current) return true;
  if (!baseline) return false;
  return (baseline.powered&&!current.powered)||(baseline.connected&&!current.connected);
}
module.exports={knownProtectedForeground:knownProtectedForeground,protectedForeground:protectedForeground,parseTechnologies:parseTechnologies,degraded:degraded};
