import { PreferredLanguage } from '../types/marketplace';

export interface ExtraTranslations {
  bothRoleTitle: string;
  bothRoleDesc: string;
  farmerNameLabel: string;
  providerNameLabel: string;
  farmerRegionLabel: string;
  providerRegionLabel: string;
  singleRoleLockedHint: string;
  roleUnauthorizedMsg: string;
  notificationsBtn: string;
  // Find Nearby Tractors (Module 3)
  findTractorsTitle: string;
  findTractorsTab: string;
  allServicesTab: string;
  useGpsLocation: string;
  gpsActiveLabel: string;
  gpsDeniedHint: string;
  manualLocationLabel: string;
  radiusFilterLabel: string;
  categoryFilterLabel: string;
  minHpLabel: string;
  maxPriceLabel: string;
  anyLabel: string;
  noTractorsFound: string;
  noTractorsHint: string;
  hpUnit: string;
  coverageLabel: string;
  ratesAvailableLabel: string;
  // Provider Equipment & Services (Modules 4 & 5)
  requestsTab: string;
  myEquipmentTab: string;
  myServicesTab: string;
  addTractorBtn: string;
  addNewServiceBtn: string;
  editEquipmentTitle: string;
  brandLabel: string;
  hpLabel: string;
  tractorCategoryLabel: string;
  pricePerHourLabel: string;
  pricePerAcreLabel: string;
  pricePerDayLabel: string;
  coverageRadiusLabel: string;
  additionalChargesLabel: string;
  uploadPhotosLabel: string;
  photosHint: string;
  disableListingBtn: string;
  enableListingBtn: string;
  disabledBadge: string;
  customServiceLabel: string;
  // Bookings, Location Sharing & Management (Modules 6-9)
  bookingIdLabel: string;
  selectRateUnitLabel: string;
  durationAreaLabel: string;
  useMyFieldLocationBtn: string;
  fieldCoordsSaved: string;
  bookingSummaryTitle: string;
  navigateOnMap: string;
  callProvider: string;
  providerContactTitle: string;
  rejectionReasonTitle: string;
  rejectionReasonPlaceholder: string;
  confirmRejectBtn: string;
  optionalLabel: string;
  rejectedReasonPrefix: string;
  tabNewRequests: string;
  tabAccepted: string;
  tabActive: string;
  tabCompleted: string;
  tabRejected: string;
  tabCancelled: string;
  // Zepto-style Farm / Service Address Book & Separate Dashboards
  addressBookTitleFarmer: string;
  addressBookTitleProvider: string;
  addFarmAddressBtn: string;
  addProviderAddressBtn: string;
  addressLabelTitle: string;
  surveyNoLabel: string;
  villageLabel: string;
  talukLabel: string;
  districtLabel: string;
  pincodeLabel: string;
  landmarkLabel: string;
  landAreaNoteLabel: string;
  setDefaultAddress: string;
  activeAddressLabel: string;
  changeAddressBtn: string;
  useCurrentGpsBtn: string;
  gpsAttachedMsg: string;
  bookingAddressHint: string;
  saveAddressBtn: string;
  nearestToFarmLabel: string;
  fromYourAddress: string;
  noAddressesSaved: string;
  defaultBadge: string;
  // Enhanced delivery-style farm address setup
  saveAsLabel: string;
  saveAsHint: string;
  landDetailsSectionTitle: string;
  villageSectionTitle: string;
  landAcresLabel: string;
  cropAccessLabel: string;
  addressPreviewLabel: string;
  detectLocationBtn: string;
  gpsNotPinnedHint: string;
  otherPresetLabel: string;
  // Demo Showcase Controls
  quickDemoTitle: string;
  quickDemoHint: string;
  demoFarmerBtn: string;
  demoProviderBtn: string;
  loadDemoDataBtn: string;
  loadingDemoData: string;
  demoLoadedBanner: string;
  // Optional Voice-to-Text Dictation & Smart GPS
  voiceSpeakBtn: string;
  voiceListening: string;
  voiceHintOptional: string;
  voiceUnsupported: string;
  voicePermissionDenied: string;
  voiceOpenNewTab: string;
  voiceNoMicDevice: string;
  gpsDetecting: string;
  gpsApproximateMsg: string;
  gpsHubFallbackMsg: string;
  // Simple Farmer 3-Step Guide
  easyStepsTitle: string;
  easyStep1Title: string;
  easyStep1Desc: string;
  easyStep2Title: string;
  easyStep2Desc: string;
  easyStep3Title: string;
  easyStep3Desc: string;
  shareExactGpsCheckbox: string;
  gpsSharedAllowedNotice: string;
  gpsPrivateNotice: string;
  // Live Farm GPS, Reverse Geocoding, Karnataka Districts & Theme Toggle
  stateLabel: string;
  selectDistrictPlaceholder: string;
  districtPlaceholderOther: string;
  karnatakaDistrictsHint: string;
  gpsDetectingAddress: string;
  gpsErrorDenied: string;
  gpsErrorUnavailable: string;
  gpsErrorTimeout: string;
  gpsErrorInsecure: string;
  gpsErrorUnsupported: string;
  reverseGeocodeError: string;
  adjustMarkerHint: string;
  confirmLocationBtn: string;
  locationConfirmedBadge: string;
  themeLightLabel: string;
  themeDarkLabel: string;
  switchToDarkTooltip: string;
  switchToLightTooltip: string;
  // Clean address, searchable map, optional equipment pricing & separate portals
  fullAddressLabel: string;
  fullAddressPlaceholder: string;
  searchLocationPlaceholder: string;
  searchingLocation: string;
  locationSearchNoResults: string;
  optionalPriceLabel: string;
  priceOnRequestLabel: string;
  farmerPortalTab: string;
  providerPortalTab: string;
  loginTab: string;
  registerTab: string;
  farmerLoginTitle: string;
  farmerRegisterTitle: string;
  providerLoginTitle: string;
  providerRegisterTitle: string;
}

export const EXTRA_TRANSLATIONS: Record<PreferredLanguage, ExtraTranslations> = {
  English: {
    bothRoleTitle: 'Both (Farmer & Provider)',
    bothRoleDesc: 'Use one account to book farm services and also list your own tractors or services.',
    farmerNameLabel: 'Farmer Name',
    providerNameLabel: 'Provider / Operator Name',
    farmerRegionLabel: 'Farmer Region',
    providerRegionLabel: 'Provider Service Area',
    singleRoleLockedHint: 'This account is registered for a single role. Switch tabs only appear on dual-role accounts.',
    roleUnauthorizedMsg: 'Your account is not registered for that dashboard role.',
    notificationsBtn: 'Alerts',
    findTractorsTitle: 'Find Nearby Tractors',
    findTractorsTab: 'Find Nearby Tractors',
    allServicesTab: 'All Farm Services',
    useGpsLocation: 'Use My GPS Location',
    gpsActiveLabel: 'Using GPS location',
    gpsDeniedHint: 'GPS permission declined or unavailable. Select a hub or enter location manually.',
    manualLocationLabel: 'Or choose hub / enter village',
    radiusFilterLabel: 'Radius',
    categoryFilterLabel: 'Tractor Type',
    minHpLabel: 'Min HP',
    maxPriceLabel: 'Max Price (₹)',
    anyLabel: 'Any',
    noTractorsFound: 'No live tractor listings found within this distance and filter.',
    noTractorsHint: 'Increase the search radius, clear filters, or ask a service provider to list tractors.',
    hpUnit: 'HP',
    coverageLabel: 'Coverage',
    ratesAvailableLabel: 'Rates',
    requestsTab: 'Booking Requests',
    myEquipmentTab: 'My Equipment',
    myServicesTab: 'My Services',
    addTractorBtn: 'Add Tractor / Equipment',
    addNewServiceBtn: 'Add Agricultural Service',
    editEquipmentTitle: 'Edit Tractor / Equipment',
    brandLabel: 'Brand',
    hpLabel: 'Horsepower (HP)',
    tractorCategoryLabel: 'Tractor Category',
    pricePerHourLabel: 'Price / Hour (₹)',
    pricePerAcreLabel: 'Price / Acre (₹)',
    pricePerDayLabel: 'Price / Day (₹)',
    coverageRadiusLabel: 'Service Coverage Radius (km)',
    additionalChargesLabel: 'Additional Charges (Optional)',
    uploadPhotosLabel: 'Photos (up to 4)',
    photosHint: 'Upload clear equipment photos from your device.',
    disableListingBtn: 'Pause Listing',
    enableListingBtn: 'Enable Listing',
    disabledBadge: 'Paused',
    customServiceLabel: 'Custom Service Category / Name',
    bookingIdLabel: 'Booking ID',
    selectRateUnitLabel: 'Select Pricing Option',
    durationAreaLabel: 'Duration / Area',
    useMyFieldLocationBtn: 'Share Current GPS Location',
    fieldCoordsSaved: 'GPS coordinates attached',
    bookingSummaryTitle: 'Booking Summary',
    navigateOnMap: 'Navigate on Map',
    callProvider: 'Call Provider',
    providerContactTitle: 'Assigned Service Provider',
    rejectionReasonTitle: 'Decline Booking Request',
    rejectionReasonPlaceholder: 'Optional reason (e.g., Tractor booked for another field at this time)',
    confirmRejectBtn: 'Confirm Decline',
    optionalLabel: 'Optional',
    rejectedReasonPrefix: 'Decline reason',
    tabNewRequests: 'New Requests',
    tabAccepted: 'Accepted',
    tabActive: 'Active',
    tabCompleted: 'Completed',
    tabRejected: 'Rejected',
    tabCancelled: 'Cancelled',
    addressBookTitleFarmer: 'Saved Farm & Land Addresses',
    addressBookTitleProvider: 'Saved Service Base Addresses',
    addFarmAddressBtn: 'Add Farm / Land Address',
    addProviderAddressBtn: 'Add Service Base Address',
    addressLabelTitle: 'Address Label',
    surveyNoLabel: 'Survey / Plot / House No.',
    villageLabel: 'Village / Town',
    talukLabel: 'Taluk / Block',
    districtLabel: 'District / Hub',
    pincodeLabel: 'Pincode',
    landmarkLabel: 'Landmark / Road',
    landAreaNoteLabel: 'Land Size & Crop (Optional)',
    setDefaultAddress: 'Use as active address',
    activeAddressLabel: 'Farm Address',
    changeAddressBtn: 'Change / Add',
    useCurrentGpsBtn: 'Attach GPS Pin',
    gpsAttachedMsg: 'GPS pin attached',
    bookingAddressHint: 'Bookings are matched and scheduled for this selected farm address.',
    saveAddressBtn: 'Save Address',
    nearestToFarmLabel: 'Nearest to My Farm',
    fromYourAddress: 'from farm',
    noAddressesSaved: 'No saved addresses yet. Add your farm or service address.',
    defaultBadge: 'Active',
    saveAsLabel: 'Save this farm as',
    saveAsHint: 'Pick a simple nickname to recognize this farm location during booking, or choose Other.',
    landDetailsSectionTitle: '1. State & District',
    villageSectionTitle: '2. Village / Town & Full Address',
    landAcresLabel: 'Land Size (Acres / Guntha)',
    cropAccessLabel: 'Crop & Tractor Road Access',
    addressPreviewLabel: 'Dispatch Address Preview',
    detectLocationBtn: 'Detect Farm GPS',
    gpsNotPinnedHint: 'Using district hub coordinates until you attach GPS or pick on map',
    otherPresetLabel: 'Other',
    quickDemoTitle: 'Instant Demo Login',
    quickDemoHint: 'Open a pre-loaded Farmer or Service Provider dashboard immediately with sample bookings and equipment.',
    demoFarmerBtn: 'Demo Farmer (Ramesh)',
    demoProviderBtn: 'Demo Provider (Kaveri Agro)',
    loadDemoDataBtn: 'Load Demo Data',
    loadingDemoData: 'Loading Demo Data...',
    demoLoadedBanner: 'Demo details loaded for your dashboard.',
    voiceSpeakBtn: 'Speak to type',
    voiceListening: 'Listening... Tap to stop',
    voiceHintOptional: 'Optional: tap mic and speak to fill this box',
    voiceUnsupported: 'Voice typing is not supported on this browser; please type normally.',
    voicePermissionDenied: 'Mic access blocked. Allow Microphone in browser settings or open in a full tab.',
    voiceOpenNewTab: 'Open full tab for mic',
    voiceNoMicDevice: 'No microphone found on this device; please type normally.',
    gpsDetecting: 'Finding GPS...',
    gpsApproximateMsg: 'Network location attached',
    gpsHubFallbackMsg: 'Using district hub pin — tap Detect Farm GPS on your mobile outdoors for exact pin.',
    easyStepsTitle: 'How to Book in 3 Simple Steps',
    easyStep1Title: '1. Choose Farm Address',
    easyStep1Desc: 'Pick or add your village & farm address above.',
    easyStep2Title: '2. Pick Machine or Service',
    easyStep2Desc: 'Tap any service box below (Tractor, Harvester, JCB, Drone & more).',
    easyStep3Title: '3. Book & Track',
    easyStep3Desc: 'Choose date, pay on spot or online, and track arrival.',
    shareExactGpsCheckbox: 'Share my precise GPS coordinates with the assigned provider',
    gpsSharedAllowedNotice: 'Precise GPS will be shared only with the provider assigned to this booking.',
    gpsPrivateNotice: 'Precise GPS stays private — only your written farm/village address will be shared.',
    stateLabel: 'State',
    selectDistrictPlaceholder: 'Select Karnataka district (31 districts)',
    districtPlaceholderOther: 'Enter district name',
    karnatakaDistrictsHint: 'All 31 Karnataka districts supported',
    gpsDetectingAddress: 'Detecting GPS & identifying farm address...',
    gpsErrorDenied: 'Location permission denied. Allow browser location access or drag the map pin manually.',
    gpsErrorUnavailable: 'GPS is off or unavailable on this device. Enable device location or set the map pin manually.',
    gpsErrorTimeout: 'GPS request timed out. Move to an open area and try again, or place the pin on the map.',
    gpsErrorInsecure: 'Live GPS requires a secure HTTPS connection.',
    gpsErrorUnsupported: 'Your browser does not support GPS geolocation. Please enter your farm address manually.',
    reverseGeocodeError: 'GPS coordinates found, but automatic address lookup failed. Please select district and village manually.',
    adjustMarkerHint: 'Drag the marker, search a place, or tap anywhere on the map to adjust location.',
    confirmLocationBtn: 'Confirm Farm Location',
    locationConfirmedBadge: 'Farm Location Confirmed',
    themeLightLabel: 'Light',
    themeDarkLabel: 'Dark',
    switchToDarkTooltip: 'Switch to Dark Mode',
    switchToLightTooltip: 'Switch to Light Mode',
    fullAddressLabel: 'Full Address',
    fullAddressPlaceholder: 'Village, road, nearby temple or approach directions',
    searchLocationPlaceholder: 'Search village, town, or address...',
    searchingLocation: 'Searching locations...',
    locationSearchNoResults: 'No matching places found. Try another town or village name.',
    optionalPriceLabel: 'Price (₹) — Optional for equipment',
    priceOnRequestLabel: 'Price on request',
    farmerPortalTab: 'Farmer Portal',
    providerPortalTab: 'Service Provider Portal',
    loginTab: 'Login',
    registerTab: 'Register',
    farmerLoginTitle: 'Farmer Login',
    farmerRegisterTitle: 'Farmer Registration',
    providerLoginTitle: 'Service Provider Login',
    providerRegisterTitle: 'Service Provider Registration',
  },
  Kannada: {
    bothRoleTitle: 'ಎರಡೂ (ರೈತ ಮತ್ತು ಸೇವಾ ಪೂರೈಕೆದಾರ)',
    bothRoleDesc: 'ಒಂದೇ ಖಾತೆಯಲ್ಲಿ ಸೇವೆ ಬುಕ್ ಮಾಡಿ ಮತ್ತು ನಿಮ್ಮ ಟ್ರ್ಯಾಕ್ಟರ್ ಅಥವಾ ಸೇವೆಗಳನ್ನು ಸೇರಿಸಿ.',
    farmerNameLabel: 'ರೈತರ ಹೆಸರು',
    providerNameLabel: 'ಸೇವಾ ಪೂರೈಕೆದಾರರ ಹೆಸರು',
    farmerRegionLabel: 'ರೈತರ ಪ್ರದೇಶ',
    providerRegionLabel: 'ಸೇವಾ ಪ್ರದೇಶ',
    singleRoleLockedHint: 'ಈ ಖಾತೆ ಒಂದೇ ಪಾತ್ರಕ್ಕೆ ನೋಂದಾಯಿಸಲಾಗಿದೆ.',
    roleUnauthorizedMsg: 'ಈ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಪಾತ್ರಕ್ಕೆ ನಿಮ್ಮ ಖಾತೆಗೆ ಅನುಮತಿ ಇಲ್ಲ.',
    notificationsBtn: 'ಸೂಚನೆಗಳು',
    findTractorsTitle: 'ಹತ್ತಿರದ ಟ್ರ್ಯಾಕ್ಟರ್‌ಗಳನ್ನು ಹುಡುಕಿ',
    findTractorsTab: 'ಹತ್ತಿರದ ಟ್ರ್ಯಾಕ್ಟರ್‌ಗಳು',
    allServicesTab: 'ಎಲ್ಲಾ ಕೃಷಿ ಸೇವೆಗಳು',
    useGpsLocation: 'ನನ್ನ GPS ಸ್ಥಳ ಬಳಸಿ',
    gpsActiveLabel: 'GPS ಸ್ಥಳ ಬಳಸಲಾಗುತ್ತಿದೆ',
    gpsDeniedHint: 'GPS ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಪ್ರದೇಶವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    manualLocationLabel: 'ಪ್ರದೇಶ ಆಯ್ಕೆಮಾಡಿ',
    radiusFilterLabel: 'ವ್ಯಾಪ್ತಿ',
    categoryFilterLabel: 'ಟ್ರ್ಯಾಕ್ಟರ್ ವಿಧ',
    minHpLabel: 'ಕನಿಷ್ಠ HP',
    maxPriceLabel: 'ಗರಿಷ್ಠ ಬೆಲೆ (₹)',
    anyLabel: 'ಎಲ್ಲಾ',
    noTractorsFound: 'ಈ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಲಭ್ಯವಿರುವ ಟ್ರ್ಯಾಕ್ಟರ್‌ಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
    noTractorsHint: 'ದಯವಿಟ್ಟು ವ್ಯಾಪ್ತಿಯನ್ನು ಹೆಚ್ಚಿಸಿ ಅಥವಾ ಫಿಲ್ಟರ್ ಬದಲಾಯಿಸಿ.',
    hpUnit: 'HP',
    coverageLabel: 'ವ್ಯಾಪ್ತಿ',
    ratesAvailableLabel: 'ದರಗಳು',
    requestsTab: 'ಬುಕಿಂಗ್ ವಿನಂತಿಗಳು',
    myEquipmentTab: 'ನನ್ನ ಉಪಕರಣಗಳು',
    myServicesTab: 'ನನ್ನ ಸೇವೆಗಳು',
    addTractorBtn: 'ಟ್ರ್ಯಾಕ್ಟರ್ ಸೇರಿಸಿ',
    addNewServiceBtn: 'ಕೃಷಿ ಸೇವೆ ಸೇರಿಸಿ',
    editEquipmentTitle: 'ಟ್ರ್ಯಾಕ್ಟರ್ ತಿದ್ದುಪಡಿ',
    brandLabel: 'ಬ್ರ್ಯಾಂಡ್',
    hpLabel: 'ಹಾರ್ಸ್‌ಪವರ್ (HP)',
    tractorCategoryLabel: 'ಟ್ರ್ಯಾಕ್ಟರ್ ವರ್ಗ',
    pricePerHourLabel: 'ಗಂಟೆಗೆ ದರ (₹)',
    pricePerAcreLabel: 'ಎಕರೆಗೆ ದರ (₹)',
    pricePerDayLabel: 'ದಿನಕ್ಕೆ ದರ (₹)',
    coverageRadiusLabel: 'ಸೇವಾ ವ್ಯಾಪ್ತಿ (ಕಿ.ಮೀ)',
    additionalChargesLabel: 'ಹೆಚ್ಚುವರಿ ಶುಲ್ಕಗಳು (ಐಚ್ಛಿಕ)',
    uploadPhotosLabel: 'ಫೋಟೋಗಳು (ಗರಿಷ್ಠ 4)',
    photosHint: 'ನಿಮ್ಮ ಸಾಧನದಿಂದ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
    disableListingBtn: 'ತಾತ್ಕಾಲಿಕವಾಗಿ ನಿಲ್ಲಿಸಿ',
    enableListingBtn: 'ಸಕ್ರಿಯಗೊಳಿಸಿ',
    disabledBadge: 'ತಾತ್ಕಾಲಿಕವಾಗಿ ನಿಲ್ಲಿಸಲಾಗಿದೆ',
    customServiceLabel: 'ಕಸ್ಟಮ್ ಸೇವೆಯ ಹೆಸರು',
    bookingIdLabel: 'ಬುಕಿಂಗ್ ID',
    selectRateUnitLabel: 'ದರ ವಿಧಾನ ಆಯ್ಕೆಮಾಡಿ',
    durationAreaLabel: 'ಸಮಯ / ವಿಸ್ತೀರ್ಣ',
    useMyFieldLocationBtn: 'ಪ್ರಸ್ತುತ GPS ಸ್ಥಳ ಹಂಚಿಕೊಳ್ಳಿ',
    fieldCoordsSaved: 'GPS ಸ್ಥಳ ಸೇರ್ಪಡೆಯಾಗಿದೆ',
    bookingSummaryTitle: 'ಬುಕಿಂಗ್ ಸಾರಾಂಶ',
    navigateOnMap: 'ನಕ್ಷೆಯಲ್ಲಿ ಮಾರ್ಗ ನೋಡಿ',
    callProvider: 'ಕರೆ ಮಾಡಿ',
    providerContactTitle: 'ನಿಯೋಜಿತ ಸೇವಾ ಪೂರೈಕೆದಾರ',
    rejectionReasonTitle: 'ಬುಕಿಂಗ್ ತಿರಸ್ಕರಿಸಿ',
    rejectionReasonPlaceholder: 'ಐಚ್ಛಿಕ ಕಾರಣ ಬರೆಯಿರಿ',
    confirmRejectBtn: 'ತಿರಸ್ಕರಿಸಿ',
    optionalLabel: 'ಐಚ್ಛಿಕ',
    rejectedReasonPrefix: 'ಕಾರಣ',
    tabNewRequests: 'ಹೊಸ ವಿನಂತಿಗಳು',
    tabAccepted: 'ಒಪ್ಪಿಕೊಂಡವು',
    tabActive: 'ಚಾಲನೆಯಲ್ಲಿ',
    tabCompleted: 'ಪೂರ್ಣಗೊಂಡವು',
    tabRejected: 'ತಿರಸ್ಕೃತ',
    tabCancelled: 'ರದ್ದಾದವು',
    addressBookTitleFarmer: 'ಉಳಿಸಿದ ಜಮೀನು / ಕೃಷಿ ವಿಳಾಸಗಳು',
    addressBookTitleProvider: 'ಉಳಿಸಿದ ಸೇವಾ ಕೇಂದ್ರ ವಿಳಾಸಗಳು',
    addFarmAddressBtn: 'ಹೊಸ ಜಮೀನು ವಿಳಾಸ ಸೇರಿಸಿ',
    addProviderAddressBtn: 'ಸೇವಾ ವಿಳಾಸ ಸೇರಿಸಿ',
    addressLabelTitle: 'ವಿಳಾಸದ ಹೆಸರು',
    surveyNoLabel: 'ಸರ್ವೆ / ಪ್ಲಾಟ್ / ಮನೆ ಸಂಖ್ಯೆ',
    villageLabel: 'ಗ್ರಾಮ / ಪಟ್ಟಣ',
    talukLabel: 'ತಾಲ್ಲೂಕು',
    districtLabel: 'ಜಿಲ್ಲೆ / ಕೇಂದ್ರ',
    pincodeLabel: 'ಪಿನ್‌ಕೋಡ್',
    landmarkLabel: 'ಹತ್ತಿರದ ಗುರುತು',
    landAreaNoteLabel: 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ ಮತ್ತು ಬೆಳೆ (ಐಚ್ಛಿಕ)',
    setDefaultAddress: 'ಸಕ್ರಿಯ ವಿಳಾಸವಾಗಿ ಬಳಸಿ',
    activeAddressLabel: 'ಜಮೀನು ವಿಳಾಸ',
    changeAddressBtn: 'ಬದಲಾಯಿಸಿ / ಸೇರಿಸಿ',
    useCurrentGpsBtn: 'GPS ಪಿನ್ ಸೇರಿಸಿ',
    gpsAttachedMsg: 'GPS ಪಿನ್ ಸೇರ್ಪಡೆಯಾಗಿದೆ',
    bookingAddressHint: 'ಆಯ್ಕೆ ಮಾಡಿದ ಈ ಜಮೀನು ವಿಳಾಸಕ್ಕೆ ಬುಕಿಂಗ್ ನಡೆಯುತ್ತದೆ.',
    saveAddressBtn: 'ವಿಳಾಸ ಉಳಿಸಿ',
    nearestToFarmLabel: 'ನನ್ನ ಜಮೀನಿಗೆ ಹತ್ತಿರ',
    fromYourAddress: 'ಜಮೀನಿಂದ',
    noAddressesSaved: 'ಯಾವುದೇ ವಿಳಾಸ ಉಳಿಸಲಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಜಮೀನು ವಿಳಾಸ ಸೇರಿಸಿ.',
    defaultBadge: 'ಸಕ್ರಿಯ',
    saveAsLabel: 'ಈ ಜಮೀನನ್ನು ಹೀಗೆ ಉಳಿಸಿ',
    saveAsHint: 'ಬುಕಿಂಗ್ ಸಮಯದಲ್ಲಿ ಗುರುತಿಸಲು ಸುಲಭವಾದ ಹೆಸರನ್ನು ಆರಿಸಿ ಅಥವಾ ಇತರೆ ಆಯ್ಕೆಮಾಡಿ.',
    landDetailsSectionTitle: '1. ರಾಜ್ಯ ಮತ್ತು ಜಿಲ್ಲೆ',
    villageSectionTitle: '2. ಗ್ರಾಮ / ಪಟ್ಟಣ ಮತ್ತು ಪೂರ್ಣ ವಿಳಾಸ',
    landAcresLabel: 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ (ಎಕರೆ / ಗುಂಟೆ)',
    cropAccessLabel: 'ಬೆಳೆ ಮತ್ತು ಟ್ರ್ಯಾಕ್ಟರ್ ದಾರಿ ವಿವರ',
    addressPreviewLabel: 'ವಿಳಾಸದ ಪೂರ್ವವೀಕ್ಷಣೆ',
    detectLocationBtn: 'GPS ಸ್ಥಳ ಪತ್ತೆಮಾಡಿ',
    gpsNotPinnedHint: 'GPS ಸೇರಿಸುವವರೆಗೆ ಜಿಲ್ಲಾ ಕೇಂದ್ರದ ಸ್ಥಳ ಬಳಸಲಾಗುತ್ತದೆ',
    otherPresetLabel: 'ಇತರೆ',
    quickDemoTitle: 'ತಕ್ಷಣದ ಡೆಮೊ ಲಾಗಿನ್',
    quickDemoHint: 'ಮಾದರಿ ಬುಕಿಂಗ್ ಮತ್ತು ಟ್ರ್ಯಾಕ್ಟರ್ ವಿವರಗಳೊಂದಿಗೆ ರೈತ ಅಥವಾ ಸೇವಾ ಪೂರೈಕೆದಾರರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ.',
    demoFarmerBtn: 'ಡೆಮೊ ರೈತ (ರಮೇಶ್)',
    demoProviderBtn: 'ಡೆಮೊ ಪೂರೈಕೆದಾರ (ಕಾವೇರಿ)',
    loadDemoDataBtn: 'ಡೆಮೊ ಡೇಟಾ ಲೋಡ್ ಮಾಡಿ',
    loadingDemoData: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    demoLoadedBanner: 'ಡೆಮೊ ವಿವರಗಳನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಲೋಡ್ ಮಾಡಲಾಗಿದೆ.',
    voiceSpeakBtn: 'ಮಾತನಾಡಿ ಟೈಪ್ ಮಾಡಿ',
    voiceListening: 'ಕೇಳುತ್ತಿದೆ... ನಿಲ್ಲಿಸಲು ಒತ್ತಿ',
    voiceHintOptional: 'ಐಚ್ಛಿಕ: ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡುವ ಮೂಲಕ ಬರೆಯಿರಿ',
    voiceUnsupported: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಟೈಪಿಂಗ್ ಲಭ್ಯವಿಲ್ಲ; ದಯವಿಟ್ಟು ಟೈಪ್ ಮಾಡಿ.',
    voicePermissionDenied: 'ಮೈಕ್ ಅನುಮತಿ ತಡೆಯಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಅನುಮತಿಸಿ ಅಥವಾ ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ.',
    voiceOpenNewTab: 'ಮೈಕ್‌ಗಾಗಿ ಪೂರ್ಣ ಟ್ಯಾಬ್ ತೆರೆಯಿರಿ',
    voiceNoMicDevice: 'ಈ ಸಾಧನದಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ಕಂಡುಬಂದಿಲ್ಲ; ದಯವಿಟ್ಟು ಟೈಪ್ ಮಾಡಿ.',
    gpsDetecting: 'GPS ಹುಡುಕುತ್ತಿದೆ...',
    gpsApproximateMsg: 'ಅಂದಾಜು ಸ್ಥಳ ಸೇರ್ಪಡೆಯಾಗಿದೆ',
    gpsHubFallbackMsg: 'ಜಿಲ್ಲಾ ಕೇಂದ್ರದ ಪಿನ್ ಬಳಸಲಾಗಿದೆ — ನಿಖರ ಸ್ಥಳಕ್ಕಾಗಿ ಮೊಬೈಲ್ GPS ಬಳಸಿ.',
    easyStepsTitle: '3 ಸುಲಭ ಹಂತಗಳಲ್ಲಿ ಬುಕ್ ಮಾಡಿ',
    easyStep1Title: '1. ಜಮೀನಿನ ವಿಳಾಸ ಆರಿಸಿ',
    easyStep1Desc: 'ಮೇಲೆ ನಿಮ್ಮ ಗ್ರಾಮ ಮತ್ತು ಪೂರ್ಣ ವಿಳಾಸವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    easyStep2Title: '2. ಸೇವೆ ಅಥವಾ ಯಂತ್ರ ಆರಿಸಿ',
    easyStep2Desc: 'ಕೆಳಗಿನ ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್, JCB ಅಥವಾ ಇತರ ಸೇವೆ ಒತ್ತಿ.',
    easyStep3Title: '3. ಬುಕ್ ಮಾಡಿ & ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
    easyStep3Desc: 'ದಿನಾಂಕ ಆರಿಸಿ ಬುಕ್ ಮಾಡಿ, ಸ್ಥಳದಲ್ಲೇ ಅಥವಾ ಆನ್‌ಲೈನ್ ಪಾವತಿಸಿ.',
    shareExactGpsCheckbox: 'ನಿಯೋಜಿತ ಸೇವಾ ಪೂರೈಕೆದಾರರೊಂದಿಗೆ ನನ್ನ ನಿಖರ GPS ಸ್ಥಳ ಹಂಚಿಕೊಳ್ಳಿ',
    gpsSharedAllowedNotice: 'ಈ ಬುಕಿಂಗ್‌ಗೆ ನಿಯೋಜಿತ ಪೂರೈಕೆದಾರರಿಗೆ ಮಾತ್ರ ನಿಖರ GPS ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತದೆ.',
    gpsPrivateNotice: 'ನಿಖರ GPS ಗೌಪ್ಯವಾಗಿರುತ್ತದೆ — ನಿಮ್ಮ ಗ್ರಾಮದ ವಿಳಾಸ ಮಾತ್ರ ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತದೆ.',
    stateLabel: 'ರಾಜ್ಯ',
    selectDistrictPlaceholder: 'ಕರ್ನಾಟಕದ ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ (31 ಜಿಲ್ಲೆಗಳು)',
    districtPlaceholderOther: 'ಜಿಲ್ಲೆಯ ಹೆಸರು ನಮೂದಿಸಿ',
    karnatakaDistrictsHint: 'ಕರ್ನಾಟಕದ ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು ಲಭ್ಯವಿವೆ',
    gpsDetectingAddress: 'GPS ಮತ್ತು ಜಮೀನಿನ ವಿಳಾಸ ಪತ್ತೆಮಾಡಲಾಗುತ್ತಿದೆ...',
    gpsErrorDenied: 'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಜರುಗಿಸಿ.',
    gpsErrorUnavailable: 'GPS ಆಫ್ ಆಗಿದೆ ಅಥವಾ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ಥಳ ಸೇವೆ ಆನ್ ಮಾಡಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಇರಿಸಿ.',
    gpsErrorTimeout: 'GPS ಸಮಯ ಮೀರಿದೆ. ತೆರೆದ ಸ್ಥಳದಿಂದ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಗುರುತಿಸಿ.',
    gpsErrorInsecure: 'ಲೈವ್ GPS ಗಾಗಿ HTTPS ಸಂಪರ್ಕ ಅಗತ್ಯವಿದೆ.',
    gpsErrorUnsupported: 'ಈ ಬ್ರೌಸರ್ GPS ಬೆಂಬಲಿಸುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ವಿಳಾಸವನ್ನು ಕೈಯಾರೆ ನಮೂದಿಸಿ.',
    reverseGeocodeError: 'GPS ಸ್ಥಳ ಸಿಕ್ಕಿದೆ, ಆದರೆ ವಿಳಾಸ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಜಿಲ್ಲೆ ಮತ್ತು ಗ್ರಾಮ ನಮೂದಿಸಿ.',
    adjustMarkerHint: 'ಸ್ಥಳ ಹುಡುಕಿ, ಪಿನ್ ಎಳೆಯಿರಿ ಅಥವಾ ನಕ್ಷೆ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ ಸರಿಹೊಂದಿಸಿ.',
    confirmLocationBtn: 'ಜಮೀನಿನ ಸ್ಥಳ ದೃಢೀಕರಿಸಿ',
    locationConfirmedBadge: 'ಜಮೀನಿನ ಸ್ಥಳ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
    themeLightLabel: 'ಲೈಟ್',
    themeDarkLabel: 'ಡಾರ್ಕ್',
    switchToDarkTooltip: 'ಡಾರ್ಕ್ ಮೋಡ್‌ಗೆ ಬದಲಾಯಿಸಿ',
    switchToLightTooltip: 'ಲೈಟ್ ಮೋಡ್‌ಗೆ ಬದಲಾಯಿಸಿ',
    fullAddressLabel: 'ಪೂರ್ಣ ವಿಳಾಸ',
    fullAddressPlaceholder: 'ಗ್ರಾಮ, ರಸ್ತೆ, ಹತ್ತಿರದ ದೇವಸ್ಥಾನ ಅಥವಾ ದಾರಿ ವಿವರ',
    searchLocationPlaceholder: 'ಗ್ರಾಮ, ಪಟ್ಟಣ ಅಥವಾ ವಿಳಾಸ ಹುಡುಕಿ...',
    searchingLocation: 'ಸ್ಥಳಗಳನ್ನು ಹುಡುಕುತ್ತಿದೆ...',
    locationSearchNoResults: 'ಯಾವುದೇ ಸ್ಥಳ ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ಪಟ್ಟಣ ಅಥವಾ ಗ್ರಾಮವನ್ನು ಪ್ರಯತ್ನಿಸಿ.',
    optionalPriceLabel: 'ದರ (₹) — ಉಪಕರಣಗಳಿಗೆ ಐಚ್ಛಿಕ',
    priceOnRequestLabel: 'ಬೆಲೆ ವಿಚಾರಣೆಗೆ',
    farmerPortalTab: 'ರೈತರ ಪೋರ್ಟಲ್',
    providerPortalTab: 'ಸೇವಾ ಪೂರೈಕೆದಾರರ ಪೋರ್ಟಲ್',
    loginTab: 'ಲಾಗಿನ್',
    registerTab: 'ನೋಂದಣಿ',
    farmerLoginTitle: 'ರೈತರ ಲಾಗಿನ್',
    farmerRegisterTitle: 'ರೈತರ ನೋಂದಣಿ',
    providerLoginTitle: 'ಸೇವಾ ಪೂರೈಕೆದಾರರ ಲಾಗಿನ್',
    providerRegisterTitle: 'ಸೇವಾ ಪೂರೈಕೆದಾರರ ನೋಂದಣಿ',
  },
  Hindi: {
    bothRoleTitle: 'दोनों (किसान और सेवा प्रदाता)',
    bothRoleDesc: 'एक ही खाते से सेवाएं बुक करें और अपने ट्रैक्टर व कृषि सेवाएं भी जोड़ें।',
    farmerNameLabel: 'किसान का नाम',
    providerNameLabel: 'सेवा प्रदाता का नाम',
    farmerRegionLabel: 'किसान क्षेत्र',
    providerRegionLabel: 'सेवा क्षेत्र',
    singleRoleLockedHint: 'यह खाता एक ही भूमिका के लिए पंजीकृत है।',
    roleUnauthorizedMsg: 'आपका खाता इस डैशबोर्ड भूमिका के लिए अधिकृत नहीं है।',
    notificationsBtn: 'सूचनाएं',
    findTractorsTitle: 'नज़दीकी ट्रैक्टर खोजें',
    findTractorsTab: 'नज़दीकी ट्रैक्टर खोजें',
    allServicesTab: 'सभी कृषि सेवाएं',
    useGpsLocation: 'मेरा GPS स्थान उपयोग करें',
    gpsActiveLabel: 'GPS स्थान सक्रिय',
    gpsDeniedHint: 'GPS उपलब्ध नहीं है। कृपया क्षेत्र चुनें।',
    manualLocationLabel: 'या क्षेत्र चुनें',
    radiusFilterLabel: 'दूरी',
    categoryFilterLabel: 'ट्रैक्टर प्रकार',
    minHpLabel: 'न्यूनतम HP',
    maxPriceLabel: 'अधिकतम मूल्य (₹)',
    anyLabel: 'सभी',
    noTractorsFound: 'इस दूरी में कोई लाइव ट्रैक्टर उपलब्ध नहीं है।',
    noTractorsHint: 'दूरी बढ़ाएं या फ़िल्टर बदलें।',
    hpUnit: 'HP',
    coverageLabel: 'दूरी सीमा',
    ratesAvailableLabel: 'दरें',
    requestsTab: 'बुकिंग अनुरोध',
    myEquipmentTab: 'मेरे उपकरण (ट्रैक्टर)',
    myServicesTab: 'मेरी सेवाएं',
    addTractorBtn: 'ट्रैक्टर / उपकरण जोड़ें',
    addNewServiceBtn: 'कृषि सेवा जोड़ें',
    editEquipmentTitle: 'ट्रैक्टर / उपकरण संपादित करें',
    brandLabel: 'ब्रांड',
    hpLabel: 'हॉर्सपावर (HP)',
    tractorCategoryLabel: 'ट्रैक्टर श्रेणी',
    pricePerHourLabel: 'प्रति घंटा दर (₹)',
    pricePerAcreLabel: 'प्रति एकड़ दर (₹)',
    pricePerDayLabel: 'प्रति दिन दर (₹)',
    coverageRadiusLabel: 'सेवा क्षेत्र दूरी (किमी)',
    additionalChargesLabel: 'अतिरिक्त शुल्क (वैकल्पिक)',
    uploadPhotosLabel: 'फ़ोटो (अधिकतम 4)',
    photosHint: 'अपने डिवाइस से स्पष्ट फ़ोटो अपलोड करें।',
    disableListingBtn: 'अस्थायी रूप से रोकें',
    enableListingBtn: 'सक्रिय करें',
    disabledBadge: 'रोका गया',
    customServiceLabel: 'कस्टम सेवा का नाम',
    bookingIdLabel: 'बुकिंग ID',
    selectRateUnitLabel: 'दर विकल्प चुनें',
    durationAreaLabel: 'अवधि / क्षेत्रफल',
    useMyFieldLocationBtn: 'वर्तमान GPS स्थान साझा करें',
    fieldCoordsSaved: 'GPS निर्देशांक जुड़े',
    bookingSummaryTitle: 'बुकिंग सारांश',
    navigateOnMap: 'मानचित्र पर मार्ग देखें',
    callProvider: 'प्रदाता को कॉल करें',
    providerContactTitle: 'चयनित सेवा प्रदाता',
    rejectionReasonTitle: 'बुकिंग अस्वीकार करें',
    rejectionReasonPlaceholder: 'वैकल्पिक कारण लिखें',
    confirmRejectBtn: 'अस्वीकार करें',
    optionalLabel: 'वैकल्पिक',
    rejectedReasonPrefix: 'अस्वीकृति कारण',
    tabNewRequests: 'नए अनुरोध',
    tabAccepted: 'स्वीकृत',
    tabActive: 'चालू काम',
    tabCompleted: 'पूर्ण',
    tabRejected: 'अस्वीकृत',
    tabCancelled: 'रद्द',
    addressBookTitleFarmer: 'सहेजे गए खेत / भूमि के पते',
    addressBookTitleProvider: 'सहेजे गए सेवा केंद्र के पते',
    addFarmAddressBtn: 'नया खेत / भूमि पता जोड़ें',
    addProviderAddressBtn: 'सेवा पता जोड़ें',
    addressLabelTitle: 'पते का नाम',
    surveyNoLabel: 'सर्वे / प्लॉट / मकान नं.',
    villageLabel: 'गांव / कस्बा',
    talukLabel: 'तहसील / ब्लॉक',
    districtLabel: 'जिला / केंद्र',
    pincodeLabel: 'पिनकोड',
    landmarkLabel: 'पास का स्थान / मार्ग',
    landAreaNoteLabel: 'खेत का क्षेत्रफल व फसल (वैकल्पिक)',
    setDefaultAddress: 'मुख्य पते के रूप में उपयोग करें',
    activeAddressLabel: 'खेत का पता',
    changeAddressBtn: 'बदलें / जोड़ें',
    useCurrentGpsBtn: 'GPS पिन जोड़ें',
    gpsAttachedMsg: 'GPS पिन जुड़ा',
    bookingAddressHint: 'बुकिंग इस चुने हुए खेत के पते के आधार पर होगी।',
    saveAddressBtn: 'पता सहेजें',
    nearestToFarmLabel: 'मेरे खेत के सबसे पास',
    fromYourAddress: 'खेत से',
    noAddressesSaved: 'अभी कोई पता सहेजा नहीं गया है।',
    defaultBadge: 'सक्रिय',
    saveAsLabel: 'इस खेत का नाम सहेजें',
    saveAsHint: 'बुकिंग के समय आसानी से पहचानने के लिए एक आसान नाम चुनें या अन्य लिखें।',
    landDetailsSectionTitle: '1. राज्य और जिला',
    villageSectionTitle: '2. गांव / कस्बा और पूरा पता',
    landAcresLabel: 'भूमि का आकार (एकड़ / बीघा)',
    cropAccessLabel: 'फसल व ट्रैक्टर रास्ते का विवरण',
    addressPreviewLabel: 'पते का पूर्वावलोकन',
    detectLocationBtn: 'खेत का GPS पता लगाएं',
    gpsNotPinnedHint: 'GPS जोड़ने तक जिला केंद्र का स्थान उपयोग होगा',
    otherPresetLabel: 'अन्य',
    quickDemoTitle: 'तुरंत डेमो लॉगिन',
    quickDemoHint: 'सैंपल बुकिंग, ट्रैक्टर और पतों के साथ सीधे किसान या सेवा प्रदाता डैशबोर्ड खोलें।',
    demoFarmerBtn: 'डेमो किसान (रमेश)',
    demoProviderBtn: 'डेमो प्रदाता (कावेरी एग्रो)',
    loadDemoDataBtn: 'डेमो डेटा लोड करें',
    loadingDemoData: 'लोड हो रहा है...',
    demoLoadedBanner: 'आपके डैशबोर्ड के लिए डेमो विवरण लोड हो गए हैं।',
    voiceSpeakBtn: 'बोलकर लिखें',
    voiceListening: 'सुन रहे हैं... रोकने को दबाएं',
    voiceHintOptional: 'वैकल्पिक: माइक दबाकर बोलकर लिखें',
    voiceUnsupported: 'इस ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है; कृपया टाइप करें।',
    voicePermissionDenied: 'माइक अनुमति रुकी हुई है। ब्राउज़र सेटिंग्स में अनुमति दें या नए टैब में खोलें।',
    voiceOpenNewTab: 'माइक के लिए फुल टैब खोलें',
    voiceNoMicDevice: 'इस डिवाइस में माइक्रोफ़ोन नहीं मिला; कृपया टाइप करें।',
    gpsDetecting: 'GPS खोज रहे हैं...',
    gpsApproximateMsg: 'अनुमानित स्थान जुड़ा',
    gpsHubFallbackMsg: 'ज़िला केंद्र पिन उपयोग हो रहा है — सटीक स्थान के लिए खेत से GPS दबाएं।',
    easyStepsTitle: '3 आसान चरणों में बुक करें',
    easyStep1Title: '1. खेत का पता चुनें',
    easyStep1Desc: 'ऊपर अपना गांव और पूरा पता चुनें या जोड़ें।',
    easyStep2Title: '2. मशीन या सेवा चुनें',
    easyStep2Desc: 'नीचे ट्रैक्टर, हार्वेस्टर, JCB, ड्रोन आदि किसी भी सेवा पर दबाएं।',
    easyStep3Title: '3. बुक करें और ट्रैक करें',
    easyStep3Desc: 'तारीख चुनें, नकद या ऑनलाइन भुगतान करें और स्थिति देखें।',
    shareExactGpsCheckbox: 'असाइन किए गए सेवा प्रदाता के साथ मेरा सटीक GPS स्थान साझा करें',
    gpsSharedAllowedNotice: 'सटीक GPS केवल इस बुकिंग के सेवा प्रदाता के साथ साझा किया जाएगा।',
    gpsPrivateNotice: 'सटीक GPS गुप्त रहेगा — केवल आपका लिखा गांव/खेत का पता साझा होगा।',
    stateLabel: 'राज्य',
    selectDistrictPlaceholder: 'कर्नाटक जिला चुनें (31 जिले)',
    districtPlaceholderOther: 'जिले का नाम लिखें',
    karnatakaDistrictsHint: 'कर्नाटक के सभी 31 जिले उपलब्ध हैं',
    gpsDetectingAddress: 'GPS और खेत का पता पहचाना जा रहा है...',
    gpsErrorDenied: 'स्थान अनुमति अस्वीकार की गई। ब्राउज़र अनुमति दें या मानचित्र पर पिन खिसकाएं।',
    gpsErrorUnavailable: 'GPS बंद है या उपलब्ध नहीं है। डिवाइस लोकेशन चालू करें या मानचित्र पर पिन सेट करें।',
    gpsErrorTimeout: 'GPS समय समाप्त हो गया। खुले स्थान से पुनः प्रयास करें या मानचित्र पर पिन लगाएं।',
    gpsErrorInsecure: 'लाइव GPS के लिए HTTPS कनेक्शन आवश्यक है।',
    gpsErrorUnsupported: 'यह ब्राउज़र GPS जियोलोकेशन का समर्थन नहीं करता। कृपया पता मैन्युअल रूप से दर्ज करें।',
    reverseGeocodeError: 'GPS निर्देशांक मिल गए, लेकिन स्वतः पता नहीं मिला। कृपया जिला व गांव चुनें।',
    adjustMarkerHint: 'स्थान खोजें, मार्कर खींचें या मानचित्र पर कहीं भी टैप करें।',
    confirmLocationBtn: 'खेत का स्थान कन्फर्म करें',
    locationConfirmedBadge: 'खेत का स्थान कन्फर्म हुआ',
    themeLightLabel: 'लाइट',
    themeDarkLabel: 'डार्क',
    switchToDarkTooltip: 'डार्क मोड चालू करें',
    switchToLightTooltip: 'लाइट मोड चालू करें',
    fullAddressLabel: 'पूरा पता',
    fullAddressPlaceholder: 'गांव, सड़क, पास का मंदिर या खेत का रास्ता',
    searchLocationPlaceholder: 'गांव, शहर या पता खोजें...',
    searchingLocation: 'स्थान खोज रहे हैं...',
    locationSearchNoResults: 'कोई मिलता स्थान नहीं मिला। दूसरा शहर या गांव खोजें।',
    optionalPriceLabel: 'मूल्य (₹) — उपकरण के लिए वैकल्पिक',
    priceOnRequestLabel: 'पूछताछ पर मूल्य',
    farmerPortalTab: 'किसान पोर्टल',
    providerPortalTab: 'सेवा प्रदाता पोर्टल',
    loginTab: 'लॉगिन',
    registerTab: 'रजिस्टर',
    farmerLoginTitle: 'किसान लॉगिन',
    farmerRegisterTitle: 'किसान पंजीकरण',
    providerLoginTitle: 'सेवा प्रदाता लॉगिन',
    providerRegisterTitle: 'सेवा प्रदाता पंजीकरण',
  },
  Telugu: {
    bothRoleTitle: 'రెండూ (రైతు & సేవా ప్రదాత)',
    bothRoleDesc: 'ఒకే ఖాతాతో సేవలు బుక్ చేయండి మరియు మీ ట్రాక్టర్లు, సేవలను కూడా జోడించండి.',
    farmerNameLabel: 'రైతు పేరు',
    providerNameLabel: 'సేవా ప్రదాత పేరు',
    farmerRegionLabel: 'రైతు ప్రాంతం',
    providerRegionLabel: 'సేవా ప్రాంతం',
    singleRoleLockedHint: 'ఈ ఖాతా ఒక పాత్రకు మాత్రమే నమోదు చేయబడింది.',
    roleUnauthorizedMsg: 'ఈ డ్యాష్‌బోర్డ్‌కు మీ ఖాతాకు అనుమతి లేదు.',
    notificationsBtn: 'సూచనలు',
    findTractorsTitle: 'సమీప ట్రాక్టర్లను కనుగొనండి',
    findTractorsTab: 'సమీప ట్రాక్టర్లు',
    allServicesTab: 'అన్ని వ్యవసాయ సేవలు',
    useGpsLocation: 'నా GPS స్థానాన్ని ఉపయోగించండి',
    gpsActiveLabel: 'GPS స్థానం సక్రియం',
    gpsDeniedHint: 'GPS అందుబాటులో లేదు. దయచేసి ప్రాంతాన్ని ఎంచుకోండి.',
    manualLocationLabel: 'లేదా ప్రాంతం ఎంచుకోండి',
    radiusFilterLabel: 'దూరం',
    categoryFilterLabel: 'ట్రాక్టర్ రకం',
    minHpLabel: 'కనిష్ట HP',
    maxPriceLabel: 'గరిష్ట ధర (₹)',
    anyLabel: 'అన్నీ',
    noTractorsFound: 'ఈ దూరంలో లైవ్ ట్రాక్టర్లు కనుగొనబడలేదు.',
    noTractorsHint: 'దూరం పెంచండి లేదా ఫిల్టర్‌లను మార్చండి.',
    hpUnit: 'HP',
    coverageLabel: 'ప్రాంత పరిధి',
    ratesAvailableLabel: 'ధరలు',
    requestsTab: 'బుకింగ్ అభ్యర్థనలు',
    myEquipmentTab: 'నా పరికరాలు (ట్రాక్టర్లు)',
    myServicesTab: 'నా సేవలు',
    addTractorBtn: 'ట్రాక్టర్ జోడించండి',
    addNewServiceBtn: 'వ్యవసాయ సేవ జోడించండి',
    editEquipmentTitle: 'ట్రాక్టర్ వివరాలు మార్చండి',
    brandLabel: 'బ్రాండ్',
    hpLabel: 'హార్స్‌పవర్ (HP)',
    tractorCategoryLabel: 'ట్రాక్టర్ వర్గం',
    pricePerHourLabel: 'గంటకు ధర (₹)',
    pricePerAcreLabel: 'ఎకరాకు ధర (₹)',
    pricePerDayLabel: 'రోజుకు ధర (₹)',
    coverageRadiusLabel: 'సేవా పరిధి (కి.మీ)',
    additionalChargesLabel: 'అదనపు ఛార్జీలు (ఐచ్ఛికం)',
    uploadPhotosLabel: 'ఫోటోలు (గరిష్టం 4)',
    photosHint: 'మీ ఫోన్ నుండి ఫోటోలను అప్‌లోడ్ చేయండి.',
    disableListingBtn: 'తాత్కాలికంగా ఆపండి',
    enableListingBtn: 'ప్రారంభించండి',
    disabledBadge: 'నిలిపివేయబడింది',
    customServiceLabel: 'కస్టమ్ సేవ పేరు',
    bookingIdLabel: 'బుకింగ్ ID',
    selectRateUnitLabel: 'ధర విధానం ఎంచుకోండి',
    durationAreaLabel: 'సమయం / విస్తీర్ణం',
    useMyFieldLocationBtn: 'ప్రస్తుత GPS స్థానం పంచుకోండి',
    fieldCoordsSaved: 'GPS స్థానం జతచేయబడింది',
    bookingSummaryTitle: 'బుకింగ్ సారాంశం',
    navigateOnMap: 'మ్యాప్‌లో మార్గం చూడండి',
    callProvider: 'కాల్ చేయండి',
    providerContactTitle: 'కేటాయించిన సేవా ప్రదాత',
    rejectionReasonTitle: 'బుకింగ్ తిరస్కరించండి',
    rejectionReasonPlaceholder: 'ఐచ్ఛిక కారణం వ్రాయండి',
    confirmRejectBtn: 'తిరస్కరించండి',
    optionalLabel: 'ఐచ్ఛికం',
    rejectedReasonPrefix: 'కారణం',
    tabNewRequests: 'కొత్త అభ్యర్థనలు',
    tabAccepted: 'ఆమోదించినవి',
    tabActive: 'జరుగుతున్నవి',
    tabCompleted: 'పూర్తయినవి',
    tabRejected: 'తిరస్కరించినవి',
    tabCancelled: 'రద్దు చేసినవి',
    addressBookTitleFarmer: 'సేవ్ చేసిన పొలం / భూమి చిరునామాలు',
    addressBookTitleProvider: 'సేవ్ చేసిన సేవా కేంద్ర చిరునామాలు',
    addFarmAddressBtn: 'కొత్త పొలం చిరునామా జోడించండి',
    addProviderAddressBtn: 'సేవా చిరునామా జోడించండి',
    addressLabelTitle: 'చిరునామా పేరు',
    surveyNoLabel: 'సర్వే / ప్లాట్ / ఇంటి నం.',
    villageLabel: 'గ్రామం / పట్టణం',
    talukLabel: 'మండలం / తాలూకా',
    districtLabel: 'జిల్లా / కేంద్రం',
    pincodeLabel: 'పిన్‌కోడ్',
    landmarkLabel: 'దగ్గరలోని గురుతు',
    landAreaNoteLabel: 'భూమి విస్తీర్ణం & పంట (ఐచ్ఛికం)',
    setDefaultAddress: 'ప్రధాన చిరునామాగా ఉపయోగించండి',
    activeAddressLabel: 'పొలం చిరునామా',
    changeAddressBtn: 'మార్చండి / జోడించండి',
    useCurrentGpsBtn: 'GPS పిన్ జోడించండి',
    gpsAttachedMsg: 'GPS పిన్ జతచేయబడింది',
    bookingAddressHint: 'ఈ పొలం చిరునామా ఆధారంగా బుకింగ్ జరుగుతుంది.',
    saveAddressBtn: 'చిరునామా సేవ్ చేయండి',
    nearestToFarmLabel: 'నా పొలానికి దగ్గర',
    fromYourAddress: 'పొలం నుండి',
    noAddressesSaved: 'ఇంకా చిరునామాలు సేవ్ చేయలేదు.',
    defaultBadge: 'సక్రియం',
    saveAsLabel: 'ఈ పొలం పేరు సేవ్ చేయండి',
    saveAsHint: 'బుకింగ్ సమయంలో గుర్తించడానికి సులభమైన పేరును ఎంచుకోండి లేదా ఇతర ఎంచుకోండి.',
    landDetailsSectionTitle: '1. రాష్ట్రం మరియు జిల్లా',
    villageSectionTitle: '2. గ్రామం / పట్టణం మరియు పూర్తి చిరునామా',
    landAcresLabel: 'భూమి విస్తీర్ణం (ఎకరాలు / గుంటలు)',
    cropAccessLabel: 'పంట మరియు ట్రాక్టర్ దారి వివరాలు',
    addressPreviewLabel: 'చిరునామా ప్రివ్యూ',
    detectLocationBtn: 'పొలం GPS గుర్తించండి',
    gpsNotPinnedHint: 'GPS పిన్ చేసే వరకు జిల్లా కేంద్రం స్థానం ఉపయోగించబడుతుంది',
    otherPresetLabel: 'ఇతర',
    quickDemoTitle: 'తక్షణ డెమో లాగిన్',
    quickDemoHint: 'నమూనా బుకింగ్‌లు మరియు ట్రాక్టర్లతో రైతు లేదా సేవా ప్రదాత డ్యాష్‌బోర్డ్‌ను వెంటనే తెరవండి.',
    demoFarmerBtn: 'డెమో రైతు (రమేష్)',
    demoProviderBtn: 'డెమో ప్రదాత (కావేరి ఆగ్రో)',
    loadDemoDataBtn: 'డెమో డేటా లోడ్ చేయండి',
    loadingDemoData: 'లోడ్ అవుతోంది...',
    demoLoadedBanner: 'మీ డ్యాష్‌బోర్డ్ కోసం డెమో వివరాలు లోడ్ చేయబడ్డాయి.',
    voiceSpeakBtn: 'మాట్లాడి టైప్ చేయండి',
    voiceListening: 'వింటోంది... ఆపడానికి నొక్కండి',
    voiceHintOptional: 'ఐచ్ఛికం: మైక్ నొక్కి మాట్లాడి వ్రాయండి',
    voiceUnsupported: 'ఈ బ్రౌజర్‌లో వాయిస్ టైపింగ్ లేదు; దయచేసి టైప్ చేయండి.',
    voicePermissionDenied: 'మైక్ అనుమతి బ్లాక్ అయింది. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతించండి లేదా పూర్తి ట్యాబ్‌లో తెరవండి.',
    voiceOpenNewTab: 'మైక్ కోసం పూర్తి ట్యాబ్ తెరవండి',
    voiceNoMicDevice: 'ఈ పరికరంలో మైక్రోఫోన్ కనుగొనబడలేదు; దయచేసి టైప్ చేయండి.',
    gpsDetecting: 'GPS వెతుకుతోంది...',
    gpsApproximateMsg: 'సుమారు స్థానం జతచేయబడింది',
    gpsHubFallbackMsg: 'జిల్లా కేంద్రం పిన్ ఉపయోగించబడింది — ఖచ్చితమైన స్థానానికి పొలం నుండి GPS నొక్కండి.',
    easyStepsTitle: '3 సులభమైన దశల్లో బుక్ చేయండి',
    easyStep1Title: '1. పొలం చిరునామా ఎంచుకోండి',
    easyStep1Desc: 'పైన మీ గ్రామం మరియు పూర్తి చిరునామా ఎంచుకోండి.',
    easyStep2Title: '2. యంత్రం లేదా సేవ ఎంచుకోండి',
    easyStep2Desc: 'క్రింద ట్రాక్టర్, హార్వెస్టర్, JCB, డ్రోన్ మొదలైనవి ఎంచుకోండి.',
    easyStep3Title: '3. బుక్ చేయండి & ట్రాక్ చేయండి',
    easyStep3Desc: 'తేదీ ఎంచుకుని బుక్ చేయండి, అక్కడే లేదా ఆన్‌లైన్‌లో చెల్లించండి.',
    shareExactGpsCheckbox: 'కేటాయించిన సేవా ప్రదాతతో నా ఖచ్చితమైన GPS స్థానం పంచుకోండి',
    gpsSharedAllowedNotice: 'ఖచ్చితమైన GPS ఈ బుకింగ్ సేవా ప్రదాతతో మాత్రమే పంచుకోబడుతుంది.',
    gpsPrivateNotice: 'ఖచ్చితమైన GPS గోప్యంగా ఉంటుంది — మీ పొలం/గ్రామ చిరునామా మాత్రమే పంచుకోబడుతుంది.',
    stateLabel: 'రాష్ట్రం',
    selectDistrictPlaceholder: 'కర్ణాటక జిల్లా ఎంచుకోండి (31 జిల్లాలు)',
    districtPlaceholderOther: 'జిల్లా పేరు నమోదు చేయండి',
    karnatakaDistrictsHint: 'కర్ణాటకలోని మొత్తం 31 జిల్లాలు అందుబాటులో ఉన్నాయి',
    gpsDetectingAddress: 'GPS మరియు పొలం చిరునామాను గుర్తిస్తోంది...',
    gpsErrorDenied: 'స్థాన అనుమతి నిరాకరించబడింది. బ్రౌజర్‌లో అనుమతి ఇవ్వండి లేదా మ్యాప్ పిన్‌ను జరపండి.',
    gpsErrorUnavailable: 'GPS ఆఫ్‌లో ఉంది లేదా అందుబాటులో లేదు. లొకేషన్ ఆన్ చేయండి లేదా మ్యాప్‌లో పిన్ ఉంచండి.',
    gpsErrorTimeout: 'GPS సమయం ముగిసింది. మళ్లీ ప్రయత్నించండి లేదా మ్యాప్‌లో పిన్ సర్దండి.',
    gpsErrorInsecure: 'లైవ్ GPS కోసం HTTPS కనెక్షన్ అవసరం.',
    gpsErrorUnsupported: 'మీ బ్రౌజర్ GPS సపోర్ట్ చేయదు. దయచేసి చిరునామాను మాన్యువల్‌గా నమోదు చేయండి.',
    reverseGeocodeError: 'GPS అక్షాంశాలు దొరికాయి కానీ చిరునామా ఆటోమేటిక్‌గా రాలేదు. దయచేసి జిల్లా, గ్రామం నమోదు చేయండి.',
    adjustMarkerHint: 'స్థలం వెతకండి, పిన్‌ను లాగండి లేదా మ్యాప్‌పై నొక్కి సరిచేయండి.',
    confirmLocationBtn: 'పొలం స్థానాన్ని నిర్ధారించండి',
    locationConfirmedBadge: 'పొలం స్థానం నిర్ధారించబడింది',
    themeLightLabel: 'లైట్',
    themeDarkLabel: 'డಾರ್క్',
    switchToDarkTooltip: 'డార్క్ మోడ్‌కు మార్చండి',
    switchToLightTooltip: 'లైట్ మోడ్‌కు మార్చండి',
    fullAddressLabel: 'పూర్తి చిరునామా',
    fullAddressPlaceholder: 'గ్రామం, రోడ్డు, దగ్గరలోని గుడి లేదా పొలం దారి వివరాలు',
    searchLocationPlaceholder: 'గ్రామం, పట్టణం లేదా చిరునామా వెతకండి...',
    searchingLocation: 'స్థానాలను వెతుకుతోంది...',
    locationSearchNoResults: 'స్థానాలు దొరకలేదు. మరో పట్టణం లేదా గ్రామం పేరు ప్రయత్నించండి.',
    optionalPriceLabel: 'ధర (₹) — పరికరాలకు ఐచ్ఛికం',
    priceOnRequestLabel: 'అభ్యర్థనపై ధర',
    farmerPortalTab: 'రైతు పోర్టల్',
    providerPortalTab: 'సేవా ప్రదాత పోర్టల్',
    loginTab: 'లాగిన్',
    registerTab: 'రిజిస్టర్',
    farmerLoginTitle: 'రైతు లాగిన్',
    farmerRegisterTitle: 'రైతు రిజిస్ట్రేషన్',
    providerLoginTitle: 'సేవా ప్రదాత లాగిన్',
    providerRegisterTitle: 'సేవా ప్రదాత రిజిస్ట్రేషన్',
  },
};
