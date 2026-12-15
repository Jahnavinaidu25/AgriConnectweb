import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KARNATAKA_DISTRICTS,
  formatCleanAddressSummary,
  isPriceOnRequest,
  matchKarnatakaHubLocations,
  normalizeCleanAddressDraft,
  resolveListingPrice,
  validateRoleAuthAttempt,
} from './marketplaceRules';

test('equipment listing allows empty/zero price and optional daily price', () => {
  const zeroTractor = resolveListingPrice({
    listingType: 'tractor',
    priceInput: '',
    pricePerHour: '',
    pricePerAcre: '',
    pricePerDay: '',
    priceUnit: 'hour',
    fallbackPrice: 500,
  });
  assert.equal(zeroTractor, 0);
  assert.equal(isPriceOnRequest(zeroTractor), true);

  const hourlyOnlyTractor = resolveListingPrice({
    listingType: 'tractor',
    priceInput: '',
    pricePerHour: '950',
    pricePerAcre: '',
    pricePerDay: '',
    priceUnit: 'hour',
  });
  assert.equal(hourlyOnlyTractor, 950);
  assert.equal(isPriceOnRequest(hourlyOnlyTractor), false);

  const serviceDefault = resolveListingPrice({
    listingType: 'service',
    priceInput: '900',
    pricePerHour: '',
    pricePerAcre: '900',
    pricePerDay: '',
    priceUnit: 'acre',
    fallbackPrice: 500,
  });
  assert.equal(serviceDefault, 900);
});

test('role auth validation prevents wrong-role login, duplicate registration, and unregistered login', () => {
  const wrongRoleLogin = validateRoleAuthAttempt({
    existingRole: 'farmer',
    requestedRole: 'provider',
    mode: 'login',
  });
  assert.equal(wrongRoleLogin.ok, false);
  assert.equal(wrongRoleLogin.code, 'ROLE_MISMATCH');

  const duplicateSameRoleReg = validateRoleAuthAttempt({
    existingRole: 'farmer',
    requestedRole: 'farmer',
    mode: 'register',
  });
  assert.equal(duplicateSameRoleReg.ok, false);
  assert.equal(duplicateSameRoleReg.code, 'DUPLICATE_REGISTRATION');

  const duplicateCrossRoleReg = validateRoleAuthAttempt({
    existingRole: 'provider',
    requestedRole: 'farmer',
    mode: 'register_check',
  });
  assert.equal(duplicateCrossRoleReg.ok, false);
  assert.equal(duplicateCrossRoleReg.code, 'ROLE_MISMATCH');

  const unregisteredLogin = validateRoleAuthAttempt({
    existingRole: null,
    requestedRole: 'provider',
    mode: 'login',
  });
  assert.equal(unregisteredLogin.ok, false);
  assert.equal(unregisteredLogin.code, 'ACCOUNT_NOT_FOUND');

  const validLogin = validateRoleAuthAttempt({
    existingRole: 'provider',
    requestedRole: 'provider',
    mode: 'login',
  });
  assert.equal(validLogin.ok, true);

  const validRegister = validateRoleAuthAttempt({
    existingRole: null,
    requestedRole: 'farmer',
    mode: 'register',
  });
  assert.equal(validRegister.ok, true);
});

test('clean address normalization keeps State, 31 Karnataka districts, Village/Town, Full Address without House/Survey numbers', () => {
  assert.equal(KARNATAKA_DISTRICTS.length, 31);
  const normalized = normalizeCleanAddressDraft({
    roleType: 'farmer',
    label: 'North Plot',
    state: 'Karnataka',
    district: 'Mysore',
    village: 'Nanjangud',
    fullAddress: 'Main Canal Road, Nanjangud',
    lat: 12.1194,
    lng: 76.6808,
    isDefault: true,
  });
  assert.equal(normalized.state, 'Karnataka');
  assert.equal(normalized.district, 'Mysuru');
  assert.equal(normalized.village, 'Nanjangud');
  assert.equal(normalized.fullAddress, 'Main Canal Road, Nanjangud');
  assert.equal('surveyOrHouseNo' in normalized, false);

  const summary = formatCleanAddressSummary(normalized);
  assert.ok(summary.includes('Main Canal Road, Nanjangud'));
  assert.ok(summary.includes('Mysuru'));
  assert.ok(summary.includes('Karnataka'));
});

test('Karnataka place search returns matches for towns and all 31 districts', () => {
  const maddurMatches = matchKarnatakaHubLocations('Maddur');
  assert.ok(maddurMatches.length >= 1);
  assert.equal(maddurMatches[0].village, 'Maddur');
  assert.equal(maddurMatches[0].district, 'Mandya');

  const vijayaMatches = matchKarnatakaHubLocations('Vijayanagara');
  assert.ok(vijayaMatches.some((m) => m.district === 'Vijayanagara'));
});
