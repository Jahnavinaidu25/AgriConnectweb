import { PreferredLanguage, PriceUnit } from '../types/marketplace';

export interface LocalizedSpecHint {
  specLabel: string;
  specPlaceholder: string;
}

export interface TranslationBundle {
  login: {
    kicker: string;
    headline: string;
    subtitle: string;
    farmerTitle: string;
    farmerDesc: string;
    providerTitle: string;
    providerDesc: string;
    signInButton: string;
    signingIn: string;
    secureHint: string;
    chooseRoleTitle: string;
    chooseRoleSubtitle: string;
    yourName: string;
    phoneLabel: string;
    districtLabel: string;
    villageLabel: string;
    businessLabel: string;
    enterDashboard: string;
    entering: string;
    signOut: string;
    phoneInputPlaceholder: string;
    sendOtpButton: string;
    otpLabel: string;
    otpSentHint: string;
    autoFillOtp: string;
    verifyOtpButton: string;
    changePhone: string;
    resendOtp: string;
    invalidPhoneError: string;
    invalidOtpError: string;
    orDivider: string;
    loginRolePrompt: string;
  };
  nav: {
    marketplace: string;
    findServices: string;
    bookings: string;
    providerHub: string;
    adminConsole: string;
    myAccount: string;
    signIn: string;
    listService: string;
  };
  marketplace: {
    welcomeBack: string;
    marketplaceSubtitle: string;
    heroHeadline: string;
    heroBody: string;
    heroKicker: string;
    heroBadge: string;
    searchPlaceholder: string;
    statCategories: string;
    statResponse: string;
    statVerified: string;
    browseByCategory: string;
    listingsShown: string;
    allCategories: string;
    filters: string;
    allDistricts: string;
    nearestFirst: string;
    priceLowHigh: string;
    priceHighLow: string;
    highestRated: string;
    availableToday: string;
    compare: string;
    selected: string;
    bookNow: string;
    available: string;
    busy: string;
    verified: string;
    newListing: string;
    noMatches: string;
    noMatchesHint: string;
    resetFilters: string;
    updates: string;
    liveAvailability: string;
    readyForScheduling: string;
    listView: string;
    mapView: string;
    tableService: string;
    tableRate: string;
    tableDistance: string;
  };
  weather: {
    fieldWeather: string;
    updated: string;
    rain: string;
    wind: string;
    rh: string;
    unavailable: string;
    retry: string;
  };
  bookingModal: {
    description: string;
    provider: string;
    serviceArea: string;
    equipmentSpecs: string;
    licenceRef: string;
    farmerReviews: string;
    noReviews: string;
    reportListing: string;
    requiredDate: string;
    preferredTime: string;
    timeHour: string;
    timeMinute: string;
    farmLocation: string;
    quantity: string;
    instructions: string;
    paymentMethod: string;
    payOnSpotTitle: string;
    payOnSpotDesc: string;
    payOnlineTitle: string;
    payOnlineDesc: string;
    payNowTest: string;
    estimatedTotal: string;
    signInToBook: string;
    submitting: string;
    submitBooking: string;
    bookingSuccess: string;
    viewBookings: string;
  };
  bookingsView: {
    title: string;
    subtitle: string;
    active: string;
    completed: string;
    cancelled: string;
    noBookings: string;
    noBookingsHint: string;
    browseServices: string;
    cancelBooking: string;
    cancelling: string;
    payOnSpotLabel: string;
    paidOnlineLabel: string;
    refundedLabel: string;
    stepRequested: string;
    stepAccepted: string;
    stepStarted: string;
    stepCompleted: string;
    rateReview: string;
    reviewSubmitted: string;
    readyToRateTitle: string;
    readyToRateHint: string;
    statusPending: string;
    statusAccepted: string;
    statusActive: string;
    statusCompleted: string;
    statusRejected: string;
    statusCancelled: string;
    ratingLabel: string;
    reviewLabel: string;
    reviewPlaceholder: string;
    cancelLabel: string;
    submitLabel: string;
    savingLabel: string;
    dateLabel: string;
    locationLabel: string;
  };
  providerView: {
    hubLabel: string;
    subtitle: string;
    addService: string;
    editProfile: string;
    activeListings: string;
    pendingRequests: string;
    upcomingJobs: string;
    completedEarnings: string;
    requestsTitle: string;
    myListingsTitle: string;
    accept: string;
    reject: string;
    startService: string;
    markCompleted: string;
    activeTab: string;
    completedTab: string;
    noActiveRequests: string;
    noCompletedJobs: string;
    noServicesYet: string;
    noServicesHint: string;
    availableStatus: string;
    busyStatus: string;
    activeListingStatus: string;
    suspendedListingStatus: string;
    farmerLabel: string;
    dateLabel: string;
    locationLabel: string;
    noteLabel: string;
    prepaidLabel: string;
    acceptedMsg: string;
    declinedMsg: string;
    startedMsg: string;
    completedMsg: string;
  };
  providerForm: {
    addTitle: string;
    editTitle: string;
    formSubtitle: string;
    categoryLabel: string;
    subcategoryLabel: string;
    listingTitleLabel: string;
    listingTitlePlaceholder: string;
    priceLabel: string;
    unitLabel: string;
    locationHubLabel: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    visualLabel: string;
    availableCheckbox: string;
    cancelButton: string;
    savingButton: string;
    saveChangesButton: string;
    publishButton: string;
    perUnitLabels: Record<PriceUnit, string>;
    visualLabels: Record<string, string>;
    localizedSubcategories: Record<string, string[]>;
    localizedSpecs: Record<string, LocalizedSpecHint>;
  };
  profileModal: {
    accountTitle: string;
    signInTitle: string;
    adminBadge: string;
    signInDesc: string;
    continueGoogle: string;
    primaryRole: string;
    farmerRole: string;
    providerRole: string;
    fullName: string;
    phoneNumber: string;
    farmingRegion: string;
    preferredLanguage: string;
    villageAddress: string;
    addressPlaceholder: string;
    providerDetailsHeading: string;
    businessName: string;
    businessPlaceholder: string;
    signOut: string;
    saving: string;
    saveProfile: string;
    notificationsTitle: string;
    noNotifications: string;
    myDetailsTitle: string;
    editDetails: string;
    cancelEdit: string;
    emailLabel: string;
    notProvided: string;
    clearBookings: string;
    clearingBookings: string;
    bookingsClearedMsg: string;
  };
  mapTracking: {
    trackOnMap: string;
    hideMap: string;
    liveTrackingTitle: string;
    providerSharingActive: string;
    providerSharingWaiting: string;
    shareMyGps: string;
    sharingGpsNow: string;
    moveCloserDemo: string;
    stopSharing: string;
    useFieldGps: string;
    providerPinLabel: string;
    farmerPinLabel: string;
    routeDistance: string;
    routeEta: string;
    calculatingRoute: string;
    mapLoading: string;
    mapUnavailable: string;
    servicesMapTitle: string;
    servicesMapHint: string;
    gpsUpdatedNote: string;
    movedCloserNote: string;
    stoppedSharingNote: string;
  };
  categories: Record<string, string>;
  shortServiceNames: Record<string, string>;
  priceUnits: Record<PriceUnit, string>;
}

const EN: TranslationBundle = {
  login: {
    kicker: 'villageAgriConnect Marketplace',
    headline: 'Sign in to enter your farming dashboard',
    subtitle: 'One simple place for farmers to book machinery and labour, and for service providers to manage requests.',
    farmerTitle: 'Farmer',
    farmerDesc: 'Book tractors, harvesters, drones, farm labour, soil test, and cold storage.',
    providerTitle: 'Service Provider',
    providerDesc: 'List your machinery or team, accept farmer bookings, and track earnings.',
    signInButton: 'Sign In with Google',
    signingIn: 'Signing in...',
    secureHint: 'Switch anytime between Farmer and Service Provider dashboards.',
    chooseRoleTitle: 'Choose Your Dashboard',
    chooseRoleSubtitle: 'Pick how you want to start. You can switch anytime using the top tabs.',
    yourName: 'Full Name',
    phoneLabel: 'Phone Number',
    districtLabel: 'District / Area',
    villageLabel: 'Village / Address',
    businessLabel: 'Business / Machinery Name',
    enterDashboard: 'Enter Dashboard',
    entering: 'Opening Dashboard...',
    signOut: 'Sign Out',
    phoneInputPlaceholder: 'Enter 10-digit mobile number',
    sendOtpButton: 'Send OTP',
    otpLabel: 'Enter 6-digit OTP',
    otpSentHint: 'Test OTP',
    autoFillOtp: 'Fill OTP',
    verifyOtpButton: 'Verify & Continue',
    changePhone: 'Change Number',
    resendOtp: 'Resend OTP',
    invalidPhoneError: 'Please enter a valid 10-digit phone number.',
    invalidOtpError: 'Please enter the 6-digit OTP shown above.',
    orDivider: 'or',
    loginRolePrompt: 'I am logging in as',
  },
  nav: {
    marketplace: 'Farmer',
    findServices: 'Find Services',
    bookings: 'My Bookings',
    providerHub: 'Service Provider',
    adminConsole: 'Admin',
    myAccount: 'Profile',
    signIn: 'Sign In',
    listService: 'List a Service',
  },
  marketplace: {
    welcomeBack: 'Namaste',
    marketplaceSubtitle: 'Agricultural Services Marketplace',
    heroHeadline: 'Find farm machinery and helpers near your field',
    heroBody: 'Compare clear prices and book trusted tractors, harvesters, drones, labour, and cold storage in a few taps.',
    heroKicker: 'Easy Farm Booking',
    heroBadge: 'Simple, trusted local booking',
    searchPlaceholder: 'Search tractor, harvester, drone, labour, cold storage...',
    statCategories: 'Service Types',
    statResponse: 'Reply Time',
    statVerified: 'Verified Providers',
    browseByCategory: 'Choose a Service',
    listingsShown: 'services found',
    allCategories: 'All Services',
    filters: 'Filter',
    allDistricts: 'All Districts',
    nearestFirst: 'Nearest First',
    priceLowHigh: 'Lowest Price',
    priceHighLow: 'Highest Price',
    highestRated: 'Top Rated',
    availableToday: 'Available Now',
    compare: 'Compare',
    selected: 'Added',
    bookNow: 'Book Now',
    available: 'Available',
    busy: 'Busy',
    verified: 'Verified',
    newListing: 'New',
    noMatches: 'No matching services found',
    noMatchesHint: 'Try choosing All Services or another district.',
    resetFilters: 'Show All Services',
    updates: 'Updates',
    liveAvailability: 'Live Availability',
    readyForScheduling: 'Farm machinery & helpers ready to book',
    listView: 'List',
    mapView: 'Map',
    tableService: 'Service',
    tableRate: 'Rate',
    tableDistance: 'Distance',
  },
  weather: {
    fieldWeather: 'Field Weather',
    updated: 'Updated',
    rain: 'rain',
    wind: 'wind',
    rh: 'humidity',
    unavailable: 'Weather unavailable',
    retry: 'Retry',
  },
  bookingModal: {
    description: 'About this service',
    provider: 'Provider',
    serviceArea: 'Area',
    equipmentSpecs: 'Machine / Crew Details',
    licenceRef: 'ID / Licence',
    farmerReviews: 'Farmer Reviews',
    noReviews: 'No reviews yet for this service.',
    reportListing: 'Report Issue',
    requiredDate: 'Select Date',
    preferredTime: 'Enter Time (AM / PM)',
    timeHour: 'Hour',
    timeMinute: 'Minute',
    farmLocation: 'Your Village / Field Location',
    quantity: 'How many',
    instructions: 'Notes for Provider (Optional)',
    paymentMethod: 'Payment Option',
    payOnSpotTitle: 'Pay on Spot',
    payOnSpotDesc: 'Pay cash or UPI after work is done',
    payOnlineTitle: 'Pay Online',
    payOnlineDesc: 'Pay online now · auto refund if cancelled',
    payNowTest: 'Pay Online Now — Auto refund if cancelled',
    estimatedTotal: 'Total Amount',
    signInToBook: 'Sign In to Book',
    submitting: 'Booking...',
    submitBooking: 'Confirm Booking',
    bookingSuccess: 'Booking confirmed! See the provider on the map and rate after work finishes in My Bookings.',
    viewBookings: 'View My Bookings',
  },
  bookingsView: {
    title: 'My Bookings',
    subtitle: 'Track your service provider on the map and rate after work finishes.',
    active: 'Active',
    completed: 'Completed',
    cancelled: 'Cancelled',
    noBookings: 'No bookings here yet',
    noBookingsHint: 'Pick a tractor, harvester, or helper from Find Services to book.',
    browseServices: 'Find Services',
    cancelBooking: 'Cancel',
    cancelling: 'Cancelling...',
    payOnSpotLabel: 'Pay on Spot',
    paidOnlineLabel: 'Paid Online',
    refundedLabel: 'Refunded',
    stepRequested: 'Requested',
    stepAccepted: 'Accepted',
    stepStarted: 'Started',
    stepCompleted: 'Completed',
    rateReview: 'Rate & Review',
    reviewSubmitted: 'Reviewed',
    readyToRateTitle: 'Work Finished — Ready to Rate',
    readyToRateHint: 'The service provider completed your booking. Share your rating now.',
    statusPending: 'Waiting for Provider',
    statusAccepted: 'Accepted',
    statusActive: 'Work Started',
    statusCompleted: 'Completed',
    statusRejected: 'Declined',
    statusCancelled: 'Cancelled',
    ratingLabel: 'Rating',
    reviewLabel: 'Review',
    reviewPlaceholder: 'Share your experience...',
    cancelLabel: 'Cancel',
    submitLabel: 'Submit',
    savingLabel: 'Saving...',
    dateLabel: 'Date',
    locationLabel: 'Location',
  },
  providerView: {
    hubLabel: 'Service Provider',
    subtitle: 'Add your machinery or helpers in simple words and manage farmer bookings.',
    addService: 'Add Service',
    editProfile: 'Edit Profile',
    activeListings: 'My Services',
    pendingRequests: 'New Requests',
    upcomingJobs: 'Active Jobs',
    completedEarnings: 'Total Earned',
    requestsTitle: 'Farmer Requests & Jobs',
    myListingsTitle: 'My Listed Services',
    accept: 'Accept',
    reject: 'Decline',
    startService: 'Start Work',
    markCompleted: 'Complete',
    activeTab: 'Active',
    completedTab: 'Completed',
    noActiveRequests: 'No active requests right now. Add your services below so nearby farmers can book you.',
    noCompletedJobs: 'No completed jobs yet.',
    noServicesYet: 'No services listed yet',
    noServicesHint: 'Click "Add Service" to publish your tractor, harvester, drone, farm labour, or equipment.',
    availableStatus: 'Available',
    busyStatus: 'Busy',
    activeListingStatus: 'Active',
    suspendedListingStatus: 'Paused by Admin',
    farmerLabel: 'Farmer',
    dateLabel: 'Date',
    locationLabel: 'Location',
    noteLabel: 'Note',
    prepaidLabel: 'Paid Online',
    acceptedMsg: 'Booking accepted!',
    declinedMsg: 'Booking declined.',
    startedMsg: 'Work started.',
    completedMsg: 'Job marked as completed! The farmer can now rate your work.',
  },
  providerForm: {
    addTitle: 'Add Farm Service',
    editTitle: 'Edit Farm Service',
    formSubtitle: 'Enter simple details farmers can easily understand.',
    categoryLabel: 'Service Type',
    subcategoryLabel: 'Work Type',
    listingTitleLabel: 'Service Name (Common Word)',
    listingTitlePlaceholder: 'e.g., Tractor, Harvester, Farm Labour',
    priceLabel: 'Price (₹)',
    unitLabel: 'Price Per',
    locationHubLabel: 'Area / District',
    descriptionLabel: 'Simple Description',
    descriptionPlaceholder: 'Write what work you do and timing in simple words...',
    visualLabel: 'Photo',
    availableCheckbox: 'Available for booking now',
    cancelButton: 'Cancel',
    savingButton: 'Saving...',
    saveChangesButton: 'Save Changes',
    publishButton: 'Publish Service',
    perUnitLabels: {
      hour: 'per hour',
      acre: 'per acre',
      day: 'per day',
      trip: 'per trip',
      quintal: 'per quintal',
      kg: 'per kg',
      sample: 'per sample',
      fixed: 'fixed fee',
    },
    visualLabels: {
      tractor_hero: 'Tractor Photo',
      harvester_field: 'Harvester Photo',
      agri_drone: 'Drone Photo',
      jcb_earthmover: 'JCB Photo',
      soil_irrigation: 'Soil Test Photo',
      drip_irrigation: 'Irrigation Photo',
      farm_labour: 'Farm Labour Photo',
      cold_storage: 'Cold Storage Photo',
      svg_seeds: 'Seeds Picture',
      svg_crops: 'Crop Sales Picture',
      svg_cattle: 'Cattle Picture',
    },
    localizedSubcategories: {
      tractor: ['Field Plowing', 'Land Tilling', 'Soil Leveling', 'Farm Transport'],
      harvester: ['Paddy Harvesting', 'Wheat Harvesting', 'Sugarcane Cutting', 'Maize Harvesting'],
      jcb: ['Farm Pond Digging', 'Trench Digging', 'Land Clearing', 'Drainage Cleaning'],
      borewell: ['Borewell Drilling', 'Borewell Cleaning', 'Water Pump Setup', 'Water Point Check'],
      drone: ['Crop Spraying', 'Fertilizer Spraying', 'Field Check'],
      soil_testing: ['Soil Check', 'Salt & pH Check', 'Water Quality Check'],
      manpower: ['Planting Crew', 'Harvesting Crew', 'Garden Care', 'Weeding Crew'],
      seeds: ['Paddy Seeds', 'Maize & Millet Seeds', 'Pulses & Oil Seeds', 'Vegetable Plants'],
      land_services: ['Land Leveling', 'Deep Plowing', 'Field Bunding', 'Farm Fencing'],
      cold_storage: ['Vegetable & Fruit Cold Room', 'Long-Term Cold Room', 'Dry Storage Shed'],
      crop_sales: ['Direct Farm Pickup', 'Crop Quality Check', 'Market Transport'],
      cattle_sales: ['Cattle Transport', 'Animal Health Check', 'Green Fodder Supply'],
      irrigation: ['Drip Pipe Setup', 'Sprinkler Setup', 'Solar Water Pump'],
      equipment_rental: ['Power Weeder', 'Chaff Cutter & Thresher', 'Crop Sprayer', 'Mulch Sheet Layer'],
    },
    localizedSpecs: {
      tractor: { specLabel: 'Machine Details (Optional)', specPlaceholder: 'e.g., 55 HP Tractor' },
      harvester: { specLabel: 'Machine Details (Optional)', specPlaceholder: 'e.g., Wet paddy harvester' },
      jcb: { specLabel: 'Machine Details (Optional)', specPlaceholder: 'e.g., JCB digger' },
      borewell: { specLabel: 'Machine Details (Optional)', specPlaceholder: 'e.g., 1,200 ft drilling rig' },
      drone: { specLabel: 'Drone Details (Optional)', specPlaceholder: 'e.g., 16 Liter spray drone' },
      soil_testing: { specLabel: 'Lab Details (Optional)', specPlaceholder: 'e.g., Report in 2 days' },
      manpower: { specLabel: 'Team Details (Optional)', specPlaceholder: 'e.g., 8 workers, 8 hours' },
      seeds: { specLabel: 'Seed Details (Optional)', specPlaceholder: 'e.g., Clean paddy seeds' },
      land_services: { specLabel: 'Work Details (Optional)', specPlaceholder: 'e.g., Land leveler with tractor' },
      cold_storage: { specLabel: 'Storage Details (Optional)', specPlaceholder: 'e.g., 2°C to 8°C cold room' },
      crop_sales: { specLabel: 'Pickup Details (Optional)', specPlaceholder: 'e.g., 10-ton truck' },
      cattle_sales: { specLabel: 'Vehicle Details (Optional)', specPlaceholder: 'e.g., Safe cattle van' },
      irrigation: { specLabel: 'Setup Details (Optional)', specPlaceholder: 'e.g., Full drip pipe fitting' },
      equipment_rental: { specLabel: 'Tool Details (Optional)', specPlaceholder: 'e.g., Petrol power weeder' },
    },
  },
  profileModal: {
    accountTitle: 'Profile',
    signInTitle: 'Sign In to villageAgriConnect',
    adminBadge: 'Administrator',
    signInDesc: 'Sign in with your Google account to book farm services or list machinery.',
    continueGoogle: 'Continue with Google',
    primaryRole: 'Default Dashboard',
    farmerRole: 'Farmer',
    providerRole: 'Service Provider',
    fullName: 'Full Name',
    phoneNumber: 'Phone Number',
    farmingRegion: 'Area / District',
    preferredLanguage: 'Preferred Language',
    villageAddress: 'Village / Address',
    addressPlaceholder: 'Village or landmark',
    providerDetailsHeading: 'Service Provider Name',
    businessName: 'Business / Machine Name (Optional)',
    businessPlaceholder: 'e.g., Kaveri Tractor Services',
    signOut: 'Sign Out',
    saving: 'Saving...',
    saveProfile: 'Save Profile',
    notificationsTitle: 'Updates & Notifications',
    noNotifications: 'No updates yet.',
    myDetailsTitle: 'My Details',
    editDetails: 'Edit Details',
    cancelEdit: 'Back',
    emailLabel: 'Email',
    notProvided: 'Not set',
    clearBookings: 'Reset Bookings to 0',
    clearingBookings: 'Clearing...',
    bookingsClearedMsg: 'All test bookings have been cleared (0).',
  },
  mapTracking: {
    trackOnMap: 'Show Map',
    hideMap: 'Hide Map',
    liveTrackingTitle: 'Provider Location',
    providerSharingActive: 'Provider location is on',
    providerSharingWaiting: 'Provider has not shared location yet',
    shareMyGps: 'Share My Location',
    sharingGpsNow: 'Location On · Tap to Stop',
    moveCloserDemo: 'Step Closer',
    stopSharing: 'Stop Sharing',
    useFieldGps: 'Set My Field Location',
    providerPinLabel: 'Service Provider',
    farmerPinLabel: 'Your Field',
    routeDistance: 'Distance',
    routeEta: 'Est. Time',
    calculatingRoute: 'Checking route...',
    mapLoading: 'Loading map...',
    mapUnavailable: 'Map is unavailable right now.',
    servicesMapTitle: 'Nearby Services Map',
    servicesMapHint: 'Tap a green pin to see price and book.',
    gpsUpdatedNote: 'On the way',
    movedCloserNote: 'Getting closer',
    stoppedSharingNote: 'Location paused',
  },
  categories: {
    tractor: 'Tractor',
    harvester: 'Harvester',
    jcb: 'JCB',
    borewell: 'Borewell',
    drone: 'Drone',
    soil_testing: 'Soil Test',
    manpower: 'Farm Labour',
    seeds: 'Seeds',
    land_services: 'Land Prep',
    cold_storage: 'Cold Storage',
    crop_sales: 'Crop Sales',
    cattle_sales: 'Cattle',
    irrigation: 'Irrigation',
    equipment_rental: 'Tool Rental',
  },
  shortServiceNames: {
    tractor: 'Tractor',
    harvester: 'Harvester',
    jcb: 'JCB',
    borewell: 'Borewell',
    drone: 'Drone',
    soil_testing: 'Soil Test',
    manpower: 'Farm Labour',
    seeds: 'Seeds',
    land_services: 'Land Prep',
    cold_storage: 'Cold Storage',
    crop_sales: 'Crop Sales',
    cattle_sales: 'Cattle',
    irrigation: 'Irrigation',
    equipment_rental: 'Tool Rental',
  },
  priceUnits: {
    hour: 'hour',
    acre: 'acre',
    day: 'day',
    trip: 'trip',
    quintal: 'quintal',
    kg: 'kg',
    sample: 'sample',
    fixed: 'fixed',
  },
};

const KN: TranslationBundle = {
  login: {
    kicker: 'ವಿಲೇಜ್ ಅಗ್ರಿಕನೆಕ್ಟ್ ಮಾರುಕಟ್ಟೆ',
    headline: 'ನಿಮ್ಮ ಕೃಷಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಪ್ರವೇಶಿಸಲು ಲಾಗಿನ್ ಆಗಿ',
    subtitle: 'ರೈತರಿಗೆ ಯಂತ್ರಗಳು ಮತ್ತು ಕಾರ್ಮಿಕರನ್ನು ಬುಕ್ ಮಾಡಲು, ಸೇವಾ ಪೂರೈಕೆದಾರರಿಗೆ ವಿನಂತಿಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಸುಲಭ ವೇದಿಕೆ.',
    farmerTitle: 'ರೈತ',
    farmerDesc: 'ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್, ಡ್ರೋನ್, ಕೃಷಿ ಕಾರ್ಮಿಕರು, ಮಣ್ಣು ಪರೀಕ್ಷೆ ಮತ್ತು ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ಬುಕ್ ಮಾಡಿ.',
    providerTitle: 'ಸೇವಾ ಪೂರೈಕೆದಾರ',
    providerDesc: 'ನಿಮ್ಮ ಯಂತ್ರಗಳು ಅಥವಾ ತಂಡವನ್ನು ಸೇರಿಸಿ, ರೈತರ ಬುಕಿಂಗ್ ಒಪ್ಪಿಕೊಳ್ಳಿ.',
    signInButton: 'ಗೂಗಲ್ ಮೂಲಕ ಲಾಗಿನ್ ಆಗಿ',
    signingIn: 'ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...',
    secureHint: 'ರೈತ ಮತ್ತು ಸೇವಾ ಪೂರೈಕೆದಾರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗಳ ನಡುವೆ ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಬಹುದು.',
    chooseRoleTitle: 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಆಯ್ಕೆಮಾಡಿ',
    chooseRoleSubtitle: 'ಮೇಲಿನ ಟ್ಯಾಬ್ ಮೂಲಕ ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಬಹುದು.',
    yourName: 'ಪೂರ್ಣ ಹೆಸರು',
    phoneLabel: 'ಫೋನ್ ಸಂಖ್ಯೆ',
    districtLabel: 'ಜಿಲ್ಲೆ / ಪ್ರದೇಶ',
    villageLabel: 'ಗ್ರಾಮ / ವಿಳಾಸ',
    businessLabel: 'ವ್ಯಾಪಾರ / ಯಂತ್ರದ ಹೆಸರು',
    enterDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ',
    entering: 'ತೆರೆಯುತ್ತಿದೆ...',
    signOut: 'ಲಾಗೌಟ್',
    phoneInputPlaceholder: '10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ',
    sendOtpButton: 'OTP ಕಳುಹಿಸಿ',
    otpLabel: '6 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ',
    otpSentHint: 'ಪರೀಕ್ಷಾ OTP',
    autoFillOtp: 'OTP ಭರ್ತಿ ಮಾಡಿ',
    verifyOtpButton: 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮುಂದುವರಿಯಿರಿ',
    changePhone: 'ಸಂಖ್ಯೆ ಬದಲಿಸಿ',
    resendOtp: 'ಮತ್ತೆ OTP ಕಳುಹಿಸಿ',
    invalidPhoneError: 'ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಫೋನ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.',
    invalidOtpError: 'ದಯವಿಟ್ಟು ಮೇಲೆ ತೋರಿಸಿದ 6 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ.',
    orDivider: 'ಅಥವಾ',
    loginRolePrompt: 'ನಾನು ಲಾಗಿನ್ ಆಗುತ್ತಿರುವುದು',
  },
  nav: {
    marketplace: 'ರೈತ',
    findServices: 'ಸೇವೆಗಳು',
    bookings: 'ನನ್ನ ಬುಕಿಂಗ್‌ಗಳು',
    providerHub: 'ಸೇವಾ ಪೂರೈಕೆದಾರ',
    adminConsole: 'ನಿರ್ವಾಹಕರು',
    myAccount: 'ಪ್ರೊಫೈಲ್',
    signIn: 'ಲಾಗಿನ್',
    listService: 'ಸೇವೆ ಸೇರಿಸಿ',
  },
  marketplace: {
    welcomeBack: 'ನಮಸ್ತೆ',
    marketplaceSubtitle: 'ಕೃಷಿ ಸೇವಾ ಮಾರುಕಟ್ಟೆ',
    heroHeadline: 'ನಿಮ್ಮ ಹೊಲದ ಹತ್ತಿರದ ಕೃಷಿ ಯಂತ್ರಗಳು ಮತ್ತು ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಿ',
    heroBody: 'ದರಗಳನ್ನು ಹೋಲಿಸಿ ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್, ಡ್ರೋನ್, ಕೃಷಿ ಕಾರ್ಮಿಕರು ಮತ್ತು ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ಅನ್ನು ಸುಲಭವಾಗಿ ಬುಕ್ ಮಾಡಿ.',
    heroKicker: 'ಸುಲಭ ಕೃಷಿ ಬುಕಿಂಗ್',
    heroBadge: 'ನಂಬಿಕಸ್ತ ಸ್ಥಳೀಯ ಸೇವೆಗಳು',
    searchPlaceholder: 'ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್, ಡ್ರೋನ್, ಕಾರ್ಮಿಕರು ಹುಡುಕಿ...',
    statCategories: 'ಸೇವಾ ವಿಧಗಳು',
    statResponse: 'ಉತ್ತರ ಸಮಯ',
    statVerified: 'ಪರಿಶೀಲಿಸಿದ ಸೇವೆಗಳು',
    browseByCategory: 'ಸೇವೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    listingsShown: 'ಸೇವೆಗಳು ಲಭ್ಯವಿವೆ',
    allCategories: 'ಎಲ್ಲಾ ಸೇವೆಗಳು',
    filters: 'ಫಿಲ್ಟರ್',
    allDistricts: 'ಎಲ್ಲಾ ಜಿಲ್ಲೆಗಳು',
    nearestFirst: 'ಹತ್ತಿರದ ಸೇವೆ ಮೊದಲು',
    priceLowHigh: 'ಕಡಿಮೆ ದರ',
    priceHighLow: 'ಹೆಚ್ಚು ದರ',
    highestRated: 'ಉತ್ತಮ ರೇಟಿಂಗ್',
    availableToday: 'ಈಗ ಲಭ್ಯವಿದೆ',
    compare: 'ಹೋಲಿಸಿ',
    selected: 'ಆಯ್ಕೆ ಮಾಡಿದೆ',
    bookNow: 'ಬುಕ್ ಮಾಡಿ',
    available: 'ಲಭ್ಯವಿದೆ',
    busy: 'ಲಭ್ಯವಿಲ್ಲ',
    verified: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
    newListing: 'ಹೊಸದು',
    noMatches: 'ಯಾವುದೇ ಸೇವೆ ಸಿಗಲಿಲ್ಲ',
    noMatchesHint: 'ಎಲ್ಲಾ ಸೇವೆಗಳು ಅಥವಾ ಬೇರೆ ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ.',
    resetFilters: 'ಎಲ್ಲಾ ಸೇವೆ ತೋರಿಸಿ',
    updates: 'ಸೂಚನೆಗಳು',
    liveAvailability: 'ತಕ್ಷಣದ ಲಭ್ಯತೆ',
    readyForScheduling: 'ಬುಕಿಂಗ್‌ಗೆ ಸಿದ್ಧವಿರುವ ಯಂತ್ರಗಳು ಮತ್ತು ಕಾರ್ಮಿಕರು',
    listView: 'ಪಟ್ಟಿ',
    mapView: 'ನಕ್ಷೆ (Map)',
    tableService: 'ಸೇವೆ',
    tableRate: 'ದರ',
    tableDistance: 'ದೂರ',
  },
  weather: {
    fieldWeather: 'ಹೊಲದ ಹವಾಮಾನ',
    updated: 'ನವೀಕರಣ',
    rain: 'ಮಳೆ',
    wind: 'ಗಾಳಿ',
    rh: 'ತೇವಾಂಶ',
    unavailable: 'ಹವಾಮಾನ ಲಭ್ಯವಿಲ್ಲ',
    retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  },
  bookingModal: {
    description: 'ಸೇವೆಯ ವಿವರ',
    provider: 'ಸೇವಾದಾರರು',
    serviceArea: 'ಪ್ರದೇಶ',
    equipmentSpecs: 'ಯಂತ್ರ / ತಂಡದ ವಿವರ',
    licenceRef: 'ಪರವಾನಗಿ ಸಂಖ್ಯೆ',
    farmerReviews: 'ರೈತರ ವಿಮರ್ಶೆಗಳು',
    noReviews: 'ಇನ್ನೂ ವಿಮರ್ಶೆಗಳಿಲ್ಲ.',
    reportListing: 'ದೂರು ನೀಡಿ',
    requiredDate: 'ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ',
    preferredTime: 'ಸಮಯ ನಮೂದಿಸಿ (AM / PM)',
    timeHour: 'ಗಂಟೆ',
    timeMinute: 'ನಿಮಿಷ',
    farmLocation: 'ನಿಮ್ಮ ಗ್ರಾಮ / ಹೊಲದ ಸ್ಥಳ',
    quantity: 'ಎಷ್ಟು',
    instructions: 'ಹೆಚ್ಚುವರಿ ಸೂಚನೆ (ಐಚ್ಛಿಕ)',
    paymentMethod: 'ಪಾವತಿ ವಿಧಾನ',
    payOnSpotTitle: 'ಸ್ಥಳದಲ್ಲೇ ಪಾವತಿ',
    payOnSpotDesc: 'ಕೆಲಸ ಮುಗಿದ ನಂತರ ನಗದು ಅಥವಾ ಯುಪಿಐ ಮೂಲಕ ಪಾವತಿಸಿ',
    payOnlineTitle: 'ಆನ್‌ಲೈನ್ ಪಾವತಿ',
    payOnlineDesc: 'ಈಗಲೇ ಆನ್‌ಲೈನ್ ಪಾವತಿಸಿ · ರದ್ದಾದರೆ ಮರುಪಾವತಿ',
    payNowTest: 'ಆನ್‌ಲೈನ್ ಪಾವತಿ — ರದ್ದಾದರೆ ಮರುಪಾವತಿ',
    estimatedTotal: 'ಒಟ್ಟು ಮೊತ್ತ',
    signInToBook: 'ಬುಕ್ ಮಾಡಲು ಲಾಗಿನ್ ಆಗಿ',
    submitting: 'ಬುಕ್ ಆಗುತ್ತಿದೆ...',
    submitBooking: 'ಬುಕಿಂಗ್ ದೃಢೀಕರಿಸಿ',
    bookingSuccess: 'ಬುಕಿಂಗ್ ಕಳುಹಿಸಲಾಗಿದೆ! ನನ್ನ ಬುಕಿಂಗ್‌ಗಳು ವಿಭಾಗದಲ್ಲಿ ನಕ್ಷೆ ನೋಡಿ ಮತ್ತು ಕೆಲಸ ಮುಗಿದ ನಂತರ ರೇಟಿಂಗ್ ನೀಡಿ.',
    viewBookings: 'ನನ್ನ ಬುಕಿಂಗ್‌ಗಳನ್ನು ನೋಡಿ',
  },
  bookingsView: {
    title: 'ನನ್ನ ಬುಕಿಂಗ್‌ಗಳು',
    subtitle: 'ನಕ್ಷೆಯಲ್ಲಿ ಸೇವಾ ಪೂರೈಕೆದಾರರನ್ನು ನೋಡಿ ಮತ್ತು ಕೆಲಸ ಮುಗಿದ ನಂತರ ರೇಟಿಂಗ್ ನೀಡಿ.',
    active: 'ಚಾಲ್ತಿ',
    completed: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    cancelled: 'ರದ್ದಾದವು',
    noBookings: 'ಯಾವುದೇ ಬುಕಿಂಗ್‌ಗಳಿಲ್ಲ',
    noBookingsHint: 'ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್ ಅಥವಾ ಕಾರ್ಮಿಕರನ್ನು ಬುಕ್ ಮಾಡಿ.',
    browseServices: 'ಸೇವೆಗಳನ್ನು ಹುಡುಕಿ',
    cancelBooking: 'ರದ್ದು ಮಾಡಿ',
    cancelling: 'ರದ್ದಾಗುತ್ತಿದೆ...',
    payOnSpotLabel: 'ಸ್ಥಳದಲ್ಲೇ ಪಾವತಿ',
    paidOnlineLabel: 'ಆನ್‌ಲೈನ್ ಪಾವತಿ',
    refundedLabel: 'ಮರುಪಾವತಿ',
    stepRequested: 'ವಿನಂತಿ',
    stepAccepted: 'ಒಪ್ಪಿದೆ',
    stepStarted: 'ಪ್ರಾರಂಭ',
    stepCompleted: 'ಪೂರ್ಣ',
    rateReview: 'ರೇಟಿಂಗ್ ಮತ್ತು ವಿಮರ್ಶೆ ನೀಡಿ',
    reviewSubmitted: 'ವಿಮರ್ಶೆ ನೀಡಲಾಗಿದೆ',
    readyToRateTitle: 'ಕೆಲಸ ಪೂರ್ಣಗೊಂಡಿದೆ — ರೇಟಿಂಗ್ ನೀಡಿ',
    readyToRateHint: 'ಸೇವಾ ಪೂರೈಕೆದಾರರು ಕೆಲಸವನ್ನು ಪೂರ್ಣಗೊಳಿಸಿದ್ದಾರೆ. ಈಗ ನಿಮ್ಮ ರೇಟಿಂಗ್ ನೀಡಿ.',
    statusPending: 'ಸೇವಾದಾರರ ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿದೆ',
    statusAccepted: 'ಒಪ್ಪಲಾಗಿದೆ',
    statusActive: 'ಕೆಲಸ ಪ್ರಾರಂಭವಾಗಿದೆ',
    statusCompleted: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    statusRejected: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
    statusCancelled: 'ರದ್ದುಗೊಂಡಿದೆ',
    ratingLabel: 'ರೇಟಿಂಗ್',
    reviewLabel: 'ವಿಮರ್ಶೆ',
    reviewPlaceholder: 'ನಿಮ್ಮ ಅನುಭವವನ್ನು ಬರೆಯಿರಿ...',
    cancelLabel: 'ರದ್ದು',
    submitLabel: 'ಸಲ್ಲಿಸಿ',
    savingLabel: 'ಉಳಿಸುತ್ತಿದೆ...',
    dateLabel: 'ದಿನಾಂಕ',
    locationLabel: 'ಸ್ಥಳ',
  },
  providerView: {
    hubLabel: 'ಸೇವಾ ಪೂರೈಕೆದಾರ',
    subtitle: 'ಸರಳ ಪದಗಳಲ್ಲಿ ನಿಮ್ಮ ಯಂತ್ರಗಳು ಅಥವಾ ಕಾರ್ಮಿಕರನ್ನು ಸೇರಿಸಿ ಮತ್ತು ಬುಕಿಂಗ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸಿ.',
    addService: 'ಸೇವೆ ಸೇರಿಸಿ',
    editProfile: 'ಪ್ರೊಫೈಲ್ ಬದಲಿಸಿ',
    activeListings: 'ನನ್ನ ಸೇವೆಗಳು',
    pendingRequests: 'ಹೊಸ ವಿನಂತಿಗಳು',
    upcomingJobs: 'ಚಾಲ್ತಿ ಕೆಲಸಗಳು',
    completedEarnings: 'ಒಟ್ಟು ಗಳಿಕೆ',
    requestsTitle: 'ರೈತರ ವಿನಂತಿಗಳು ಮತ್ತು ಕೆಲಸಗಳು',
    myListingsTitle: 'ನನ್ನ ಸೇವೆಗಳ ಪಟ್ಟಿ',
    accept: 'ಒಪ್ಪಿಕೊಳ್ಳಿ',
    reject: 'ತಿರಸ್ಕರಿಸಿ',
    startService: 'ಕೆಲಸ ಪ್ರಾರಂಭಿಸಿ',
    markCompleted: 'ಕೆಲಸ ಮುಗಿದಿದೆ',
    activeTab: 'ಚಾಲ್ತಿ',
    completedTab: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    noActiveRequests: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಸಕ್ರಿಯ ವಿನಂತಿಗಳಿಲ್ಲ. ರೈತರು ಬುಕ್ ಮಾಡಲು ಕೆಳಗೆ ನಿಮ್ಮ ಸೇವೆಗಳನ್ನು ಸೇರಿಸಿ.',
    noCompletedJobs: 'ಇನ್ನೂ ಯಾವುದೇ ಕೆಲಸ ಪೂರ್ಣಗೊಂಡಿಲ್ಲ.',
    noServicesYet: 'ಇನ್ನೂ ಯಾವುದೇ ಸೇವೆ ಸೇರಿಸಿಲ್ಲ',
    noServicesHint: 'ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್, ಡ್ರೋನ್ ಅಥವಾ ಕೃಷಿ ಕಾರ್ಮಿಕರನ್ನು ಸೇರಿಸಲು "ಸೇವೆ ಸೇರಿಸಿ" ಒತ್ತಿರಿ.',
    availableStatus: 'ಲಭ್ಯವಿದೆ',
    busyStatus: 'ಲಭ್ಯವಿಲ್ಲ',
    activeListingStatus: 'ಸಕ್ರಿಯ',
    suspendedListingStatus: 'ತಾತ್ಕಾಲಿಕವಾಗಿ ನಿಲ್ಲಿಸಲಾಗಿದೆ',
    farmerLabel: 'ರೈತ',
    dateLabel: 'ದಿನಾಂಕ',
    locationLabel: 'ಸ್ಥಳ',
    noteLabel: 'ಸೂಚನೆ',
    prepaidLabel: 'ಆನ್‌ಲೈನ್ ಪಾವತಿ',
    acceptedMsg: 'ಬುಕಿಂಗ್ ಒಪ್ಪಿಕೊಳ್ಳಲಾಗಿದೆ!',
    declinedMsg: 'ಬುಕಿಂಗ್ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ.',
    startedMsg: 'ಕೆಲಸ ಪ್ರಾರಂಭವಾಗಿದೆ.',
    completedMsg: 'ಕೆಲಸ ಪೂರ್ಣಗೊಂಡಿದೆ! ರೈತರು ಈಗ ರೇಟಿಂಗ್ ನೀಡಬಹುದು.',
  },
  providerForm: {
    addTitle: 'ಕೃಷಿ ಸೇವೆ ಸೇರಿಸಿ',
    editTitle: 'ಕೃಷಿ ಸೇವೆ ತಿದ್ದುಪಡಿ',
    formSubtitle: 'ರೈತರಿಗೆ ಸುಲಭವಾಗಿ ಅರ್ಥವಾಗುವ ಸರಳ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ.',
    categoryLabel: 'ಸೇವೆಯ ವಿಧ',
    subcategoryLabel: 'ಕೆಲಸದ ವಿಧ',
    listingTitleLabel: 'ಸೇವೆಯ ಹೆಸರು (ಸರಳ ಪದ)',
    listingTitlePlaceholder: 'ಉದಾ: ಟ್ರ್ಯಾಕ್ಟರ್, ಹಾರ್ವೆಸ್ಟರ್, ಕೃಷಿ ಕಾರ್ಮಿಕರು',
    priceLabel: 'ದರ (₹)',
    unitLabel: 'ದರದ ಘಟಕ',
    locationHubLabel: 'ಪ್ರದೇಶ / ಜಿಲ್ಲೆ',
    descriptionLabel: 'ಸರಳ ವಿವರಣೆ',
    descriptionPlaceholder: 'ನೀವು ಮಾಡುವ ಕೆಲಸ ಮತ್ತು ಸಮಯವನ್ನು ಸರಳ ಪದಗಳಲ್ಲಿ ಬರೆಯಿರಿ...',
    visualLabel: 'ಚಿತ್ರ',
    availableCheckbox: 'ಈಗ ಬುಕಿಂಗ್‌ಗೆ ಲಭ್ಯವಿದೆ',
    cancelButton: 'ರದ್ದು ಮಾಡಿ',
    savingButton: 'ಉಳಿಸುತ್ತಿದೆ...',
    saveChangesButton: 'ಬದಲಾವಣೆ ಉಳಿಸಿ',
    publishButton: 'ಸೇವೆ ಪ್ರಕಟಿಸಿ',
    perUnitLabels: {
      hour: 'ಪ್ರತಿ ಗಂಟೆಗೆ',
      acre: 'ಪ್ರತಿ ಎಕರೆಗೆ',
      day: 'ಪ್ರತಿ ದಿನಕ್ಕೆ',
      trip: 'ಪ್ರತಿ ಟ್ರಿಪ್‌ಗೆ',
      quintal: 'ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ',
      kg: 'ಪ್ರತಿ ಕೆಜಿಗೆ',
      sample: 'ಪ್ರತಿ ಮಾದರಿಗೆ',
      fixed: 'ನಿಗದಿತ ದರ',
    },
    visualLabels: {
      tractor_hero: 'ಟ್ರ್ಯಾಕ್ಟರ್ ಚಿತ್ರ',
      harvester_field: 'ಹಾರ್ವೆಸ್ಟರ್ ಚಿತ್ರ',
      agri_drone: 'ಡ್ರೋನ್ ಚಿತ್ರ',
      jcb_earthmover: 'ಜೆಸಿಬಿ ಚಿತ್ರ',
      soil_irrigation: 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ಚಿತ್ರ',
      drip_irrigation: 'ನೀರಾವರಿ ಚಿತ್ರ',
      farm_labour: 'ಕೃಷಿ ಕಾರ್ಮಿಕರ ಚಿತ್ರ',
      cold_storage: 'ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ಚಿತ್ರ',
      svg_seeds: 'ಬೀಜಗಳ ಚಿತ್ರ',
      svg_crops: 'ಬೆಳೆ ಮಾರಾಟ ಚಿತ್ರ',
      svg_cattle: 'ಪಶು ಸೇವೆ ಚಿತ್ರ',
    },
    localizedSubcategories: {
      tractor: ['ಹೊಲ ಉಳುಮೆ', 'ರೋಟವೇಟರ್ ಕೆಲಸ', 'ನೆಲ ಸಮತಟ್ಟು', 'ಸರಕು ಸಾಗಣೆ'],
      harvester: ['ಭತ್ತ ಕಟಾವು', 'ಗೋಧಿ ಕಟಾವು', 'ಕಬ್ಬು ಕಟಾವು', 'ಮೆಕ್ಕೆಜೋಳ ಕಟಾವು'],
      jcb: ['ಕೃಷಿ ಹೊಂಡ ಅಗೆತ', 'ಕಾಲುವೆ ತೋಡುವುದು', 'ಭೂಮಿ ಸ್ವಚ್ಛತೆ', 'ನೀರುಗಾಲುವೆ ಸ್ವಚ್ಛತೆ'],
      borewell: ['ಬೋರ್‌ವೆಲ್ ಕೊರೆಯುವಿಕೆ', 'ಬೋರ್‌ವೆಲ್ ಸ್ವಚ್ಛತೆ', 'ಪಂಪ್ ಅಳವಡಿಕೆ', 'ನೀರಿನ ಸ್ಥಳ ಪರೀಕ್ಷೆ'],
      drone: ['ಬೆಳೆ ಸಿಂಪಡಣೆ', 'ಗೊಬ್ಬರ ಸಿಂಪಡಣೆ', 'ಹೊಲ ಪರಿಶೀಲನೆ'],
      soil_testing: ['ಮಣ್ಣು ಪರೀಕ್ಷೆ', 'ಉಪ್ಪು ಮತ್ತು pH ಪರೀಕ್ಷೆ', 'ನೀರಿನ ಗುಣಮಟ್ಟ ಪರೀಕ್ಷೆ'],
      manpower: ['ನಾಟಿ ತಂಡ', 'ಕಟಾವು ತಂಡ', 'ತೋಟದ ಕೆಲಸ', 'ಕಳೆ ತೆಗೆಯುವ ತಂಡ'],
      seeds: ['ಭತ್ತದ ಬೀಜಗಳು', 'ಮೆಕ್ಕೆಜೋಳ ಮತ್ತು ರಾಗಿ ಬೀಜ', 'ದ್ವಿದಳ ಧಾನ್ಯ ಬೀಜಗಳು', 'ತರಕಾರಿ ಸಸಿಗಳು'],
      land_services: ['ಭೂಮಿ ಸಮತಟ್ಟು', 'ಆಳ ಉಳುಮೆ', 'ಬದು ನಿರ್ಮಾಣ', 'ಹೊಲದ ಬೇಲಿ'],
      cold_storage: ['ತರಕಾರಿ ಮತ್ತು ಹಣ್ಣು ಶೀತಲಗೃಹ', 'ದೀರ್ಘಕಾಲದ ಶೀತಲಗೃಹ', 'ಒಣ ದಾಸ್ತಾನು ಮಳಿಗೆ'],
      crop_sales: ['ಹೊಲದಿಂದ ನೇರ ಖರೀದಿ', 'ಬೆಳೆ ಗುಣಮಟ್ಟ ಪರೀಕ್ಷೆ', 'ಮಾರುಕಟ್ಟೆ ಸಾಗಣೆ'],
      cattle_sales: ['ಪಶು ಸಾಗಣೆ', 'ಪಶು ಆರೋಗ್ಯ ತಪಾಸಣೆ', 'ಹಸಿರು ಮೇವು ಪೂರೈಕೆ'],
      irrigation: ['ಹನಿ ನೀರಾವರಿ ಅಳವಡಿಕೆ', 'ತುಂತುರು ನೀರಾವರಿ', 'ಸೌರ ನೀರಿನ ಪಂಪ್'],
      equipment_rental: ['ಪವರ್ ವೀಡರ್', 'ಕಟಾವು ಯಂತ್ರ / ಒಕ್ಕಣೆ ಯಂತ್ರ', 'ಬೆಳೆ ಸಿಂಪಡಣೆ ಯಂತ್ರ', 'ಮಲ್ಚ್ ಶೀಟ್ ಯಂತ್ರ'],
    },
    localizedSpecs: {
      tractor: { specLabel: 'ಯಂತ್ರದ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: 55 HP ಟ್ರ್ಯಾಕ್ಟರ್' },
      harvester: { specLabel: 'ಯಂತ್ರದ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: ಭತ್ತದ ಹಾರ್ವೆಸ್ಟರ್' },
      jcb: { specLabel: 'ಯಂತ್ರದ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: ಜೆಸಿಬಿ' },
      borewell: { specLabel: 'ಯಂತ್ರದ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: 1,200 ಅಡಿ ಬೋರಿಂಗ್ ಯಂತ್ರ' },
      drone: { specLabel: 'ಡ್ರೋನ್ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: 16 ಲೀಟರ್ ಡ್ರೋನ್' },
      soil_testing: { specLabel: 'ಪರೀಕ್ಷೆ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: 2 ದಿನಗಳಲ್ಲಿ ವರದಿ' },
      manpower: { specLabel: 'ತಂಡದ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: 8 ಕಾರ್ಮಿಕರು, 8 ಗಂಟೆ' },
      seeds: { specLabel: 'ಬೀಜದ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: ಶುದ್ಧ ಭತ್ತದ ಬೀಜ' },
      land_services: { specLabel: 'ಕೆಲಸದ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: ಟ್ರ್ಯಾಕ್ಟರ್ ಲೆವೆಲರ್' },
      cold_storage: { specLabel: 'ಶೀತಲಗೃಹ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: 2°C ರಿಂದ 8°C' },
      crop_sales: { specLabel: 'ವಾಹನ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: 10 ಟನ್ ಲಾರಿ' },
      cattle_sales: { specLabel: 'ವಾಹನ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: ಪಶು ಸಾಗಣೆ ವಾಹನ' },
      irrigation: { specLabel: 'ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: ಸಂಪೂರ್ಣ ಹನಿ ನೀರಾವರಿ' },
      equipment_rental: { specLabel: 'ಉಪಕರಣ ವಿವರ (ಐಚ್ಛಿಕ)', specPlaceholder: 'ಉದಾ: ಪವರ್ ವೀಡರ್' },
    },
  },
  profileModal: {
    accountTitle: 'ಪ್ರೊಫೈಲ್',
    signInTitle: 'ವಿಲೇಜ್ ಅಗ್ರಿಕನೆಕ್ಟ್‌ಗೆ ಲಾಗಿನ್ ಆಗಿ',
    adminBadge: 'ನಿರ್ವಾಹಕರು',
    signInDesc: 'ಕೃಷಿ ಸೇವೆಗಳನ್ನು ಬುಕ್ ಮಾಡಲು ಅಥವಾ ಯಂತ್ರಗಳನ್ನು ಸೇರಿಸಲು ನಿಮ್ಮ ಗೂಗಲ್ ಖಾತೆಯಿಂದ ಲಾಗಿನ್ ಆಗಿ.',
    continueGoogle: 'ಗೂಗಲ್ ಮೂಲಕ ಮುಂದುವರಿಯಿರಿ',
    primaryRole: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಆಯ್ಕೆಮಾಡಿ',
    farmerRole: 'ರೈತ',
    providerRole: 'ಸೇವಾ ಪೂರೈಕೆದಾರ',
    fullName: 'ಪೂರ್ಣ ಹೆಸರು',
    phoneNumber: 'ಫೋನ್ ಸಂಖ್ಯೆ',
    farmingRegion: 'ಪ್ರದೇಶ / ಜಿಲ್ಲೆ',
    preferredLanguage: 'ಆಯ್ಕೆಯ ಭಾಷೆ',
    villageAddress: 'ಗ್ರಾಮ / ವಿಳಾಸ',
    addressPlaceholder: 'ಗ್ರಾಮ ಅಥವಾ ಗುರುತು',
    providerDetailsHeading: 'ಸೇವಾ ಪೂರೈಕೆದಾರರ ಹೆಸರು',
    businessName: 'ವ್ಯಾಪಾರ / ಯಂತ್ರದ ಹೆಸರು (ಐಚ್ಛಿಕ)',
    businessPlaceholder: 'ಉದಾ: ಕಾವೇರಿ ಟ್ರ್ಯಾಕ್ಟರ್ ಸೇವೆಗಳು',
    signOut: 'ಲಾಗೌಟ್',
    saving: 'ಉಳಿಸುತ್ತಿದೆ...',
    saveProfile: 'ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ',
    notificationsTitle: 'ಸೂಚನೆಗಳು',
    noNotifications: 'ಇನ್ನೂ ಯಾವುದೇ ಸೂಚನೆಗಳಿಲ್ಲ.',
    myDetailsTitle: 'ನನ್ನ ವಿವರಗಳು',
    editDetails: 'ವಿವರ ಬದಲಿಸಿ',
    cancelEdit: 'ಹಿಂದೆ',
    emailLabel: 'ಇಮೇಲ್',
    notProvided: 'ನೀಡಿಲ್ಲ',
    clearBookings: 'ಬುಕಿಂಗ್‌ಗಳನ್ನು 0 ಗೆ ಮರುಹೊಂದಿಸಿ',
    clearingBookings: 'ತೆರವುಗೊಳಿಸುತ್ತಿದೆ...',
    bookingsClearedMsg: 'ಎಲ್ಲಾ ಪರೀಕ್ಷಾ ಬುಕಿಂಗ್‌ಗಳನ್ನು 0 ಗೆ ತೆರವುಗೊಳಿಸಲಾಗಿದೆ.',
  },
  mapTracking: {
    trackOnMap: 'ನಕ್ಷೆ ತೋರಿಸಿ',
    hideMap: 'ನಕ್ಷೆ ಮುಚ್ಚಿ',
    liveTrackingTitle: 'ಸೇವಾ ಪೂರೈಕೆದಾರರ ಸ್ಥಳ',
    providerSharingActive: 'ಸೇವಾದಾರರ ಸ್ಥಳ ಆನ್ ಆಗಿದೆ',
    providerSharingWaiting: 'ಸೇವಾದಾರರು ಇನ್ನೂ ಸ್ಥಳ ಹಂಚಿಕೊಂಡಿಲ್ಲ',
    shareMyGps: 'ನನ್ನ ಸ್ಥಳ ಹಂಚಿಕೊಳ್ಳಿ',
    sharingGpsNow: 'ಸ್ಥಳ ಆನ್ ಆಗಿದೆ · ನಿಲ್ಲಿಸಲು ಒತ್ತಿ',
    moveCloserDemo: 'ಹತ್ತಿರ ಸರಿಸಿ',
    stopSharing: 'ನಿಲ್ಲಿಸಿ',
    useFieldGps: 'ನನ್ನ ಹೊಲದ ಸ್ಥಳ ಹೊಂದಿಸಿ',
    providerPinLabel: 'ಸೇವಾ ಪೂರೈಕೆದಾರ',
    farmerPinLabel: 'ನಿಮ್ಮ ಹೊಲ',
    routeDistance: 'ದೂರ',
    routeEta: 'ತಲುಪುವ ಸಮಯ',
    calculatingRoute: 'ದಾರಿ ನೋಡುತ್ತಿದೆ...',
    mapLoading: 'ನಕ್ಷೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    mapUnavailable: 'ಪ್ರಸ್ತುತ ನಕ್ಷೆ ಲಭ್ಯವಿಲ್ಲ.',
    servicesMapTitle: 'ಹತ್ತಿರದ ಸೇವೆಗಳ ನಕ್ಷೆ',
    servicesMapHint: 'ದರ ನೋಡಲು ಮತ್ತು ಬುಕ್ ಮಾಡಲು ಹಸಿರು ಪಿನ್ ಒತ್ತಿರಿ.',
    gpsUpdatedNote: 'ದಾರಿಯಲ್ಲಿದ್ದಾರೆ',
    movedCloserNote: 'ಹತ್ತಿರ ಬರುತ್ತಿದ್ದಾರೆ',
    stoppedSharingNote: 'ಸ್ಥಳ ನಿಲ್ಲಿಸಲಾಗಿದೆ',
  },
  categories: {
    tractor: 'ಟ್ರ್ಯಾಕ್ಟರ್',
    harvester: 'ಹಾರ್ವೆಸ್ಟರ್',
    jcb: 'ಜೆಸಿಬಿ',
    borewell: 'ಬೋರ್‌ವೆಲ್',
    drone: 'ಡ್ರೋನ್',
    soil_testing: 'ಮಣ್ಣು ಪರೀಕ್ಷೆ',
    manpower: 'ಕೃಷಿ ಕಾರ್ಮಿಕರು',
    seeds: 'ಬೀಜಗಳು',
    land_services: 'ಭೂಮಿ ಸಿದ್ಧತೆ',
    cold_storage: 'ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್',
    crop_sales: 'ಬೆಳೆ ಮಾರಾಟ',
    cattle_sales: 'ಪಶು ಸೇವೆ',
    irrigation: 'ನೀರಾವರಿ',
    equipment_rental: 'ಉಪಕರಣ ಬಾಡಿಗೆ',
  },
  shortServiceNames: {
    tractor: 'ಟ್ರ್ಯಾಕ್ಟರ್',
    harvester: 'ಹಾರ್ವೆಸ್ಟರ್',
    jcb: 'ಜೆಸಿಬಿ',
    borewell: 'ಬೋರ್‌ವೆಲ್',
    drone: 'ಡ್ರೋನ್',
    soil_testing: 'ಮಣ್ಣು ಪರೀಕ್ಷೆ',
    manpower: 'ಕೃಷಿ ಕಾರ್ಮಿಕರು',
    seeds: 'ಬೀಜಗಳು',
    land_services: 'ಭೂಮಿ ಸಿದ್ಧತೆ',
    cold_storage: 'ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್',
    crop_sales: 'ಬೆಳೆ ಮಾರಾಟ',
    cattle_sales: 'ಪಶು ಸೇವೆ',
    irrigation: 'ನೀರಾವರಿ',
    equipment_rental: 'ಉಪಕರಣಗಳು',
  },
  priceUnits: {
    hour: 'ಗಂಟೆ',
    acre: 'ಎಕರೆ',
    day: 'ದಿನ',
    trip: 'ಟ್ರಿಪ್',
    quintal: 'ಕ್ವಿಂಟಾಲ್',
    kg: 'ಕೆಜಿ',
    sample: 'ಮಾದರಿ',
    fixed: 'ನಿಗದಿತ',
  },
};

const HI: TranslationBundle = {
  login: {
    kicker: 'विलेज एग्रीकनेक्ट मार्केटप्लेस',
    headline: 'अपने कृषि डैशबोर्ड में जाने के लिए लॉगिन करें',
    subtitle: 'किसानों के लिए मशीन और मज़दूर बुक करने तथा सेवा प्रदाताओं के लिए बुकिंग संभालने का आसान मंच।',
    farmerTitle: 'किसान',
    farmerDesc: 'ट्रैक्टर, हार्वेस्टर, ड्रोन, खेत मज़दूर, मिट्टी जांच और कोल्ड स्टोरेज बुक करें।',
    providerTitle: 'सेवा प्रदाता',
    providerDesc: 'अपनी मशीन या टीम जोड़ें, बुकिंग स्वीकार करें और कमाई देखें।',
    signInButton: 'Google से लॉगिन करें',
    signingIn: 'लॉगिन हो रहा है...',
    secureHint: 'किसान और सेवा प्रदाता डैशबोर्ड के बीच कभी भी बदलें।',
    chooseRoleTitle: 'अपना डैशबोर्ड चुनें',
    chooseRoleSubtitle: 'ऊपर दिए टैब से आप कभी भी किसान और सेवा प्रदाता के बीच बदल सकते हैं।',
    yourName: 'पूरा नाम',
    phoneLabel: 'फोन नंबर',
    districtLabel: 'जिला / क्षेत्र',
    villageLabel: 'गांव / पता',
    businessLabel: 'व्यापार / मशीन का नाम',
    enterDashboard: 'डैशबोर्ड खोलें',
    entering: 'खुल रहा है...',
    signOut: 'लॉगआउट',
    phoneInputPlaceholder: '10 अंकों का मोबाइल नंबर डालें',
    sendOtpButton: 'OTP भेजें',
    otpLabel: '6 अंकों का OTP डालें',
    otpSentHint: 'टेस्ट OTP',
    autoFillOtp: 'OTP भरें',
    verifyOtpButton: 'सत्यापित करें और आगे बढ़ें',
    changePhone: 'नंबर बदलें',
    resendOtp: 'OTP फिर भेजें',
    invalidPhoneError: 'कृपया सही 10 अंकों का मोबाइल नंबर डालें।',
    invalidOtpError: 'कृपया ऊपर दिखाया गया 6 अंकों का OTP डालें।',
    orDivider: 'या',
    loginRolePrompt: 'मैं इस रूप में लॉगिन कर रहा हूँ',
  },
  nav: {
    marketplace: 'किसान',
    findServices: 'सेवाएं',
    bookings: 'मेरी बुकिंग',
    providerHub: 'सेवा प्रदाता',
    adminConsole: 'एडमिन',
    myAccount: 'प्रोफ़ाइल',
    signIn: 'लॉगिन',
    listService: 'सेवा जोड़ें',
  },
  marketplace: {
    welcomeBack: 'नमस्ते',
    marketplaceSubtitle: 'कृषि सेवा बाज़ार',
    heroHeadline: 'अपने खेत के पास कृषि मशीनें और मज़दूर आसानी से खोजें',
    heroBody: 'सही दाम देखें और ट्रैक्टर, हार्वेस्टर, ड्रोन, खेत मज़दूर और कोल्ड स्टोरेज तुरंत बुक करें।',
    heroKicker: 'आसान किसान बुकिंग',
    heroBadge: 'भरोसेमंद स्थानीय सेवाएं',
    searchPlaceholder: 'ट्रैक्टर, हार्वेस्टर, ड्रोन, मज़दूर, कोल्ड स्टोरेज खोजें...',
    statCategories: 'सेवा प्रकार',
    statResponse: 'जवाब समय',
    statVerified: 'सत्यापित सेवाएं',
    browseByCategory: 'सेवा चुनें',
    listingsShown: 'सेवाएं उपलब्ध',
    allCategories: 'सभी सेवाएं',
    filters: 'फ़िल्टर',
    allDistricts: 'सभी जिले',
    nearestFirst: 'सबसे पास पहले',
    priceLowHigh: 'कम दाम',
    priceHighLow: 'ज्यादा दाम',
    highestRated: 'बेहतर रेटिंग',
    availableToday: 'अभी उपलब्ध',
    compare: 'तुलना करें',
    selected: 'चुना गया',
    bookNow: 'बुक करें',
    available: 'उपलब्ध',
    busy: 'व्यस्त',
    verified: 'सत्यापित',
    newListing: 'नया',
    noMatches: 'कोई सेवा नहीं मिली',
    noMatchesHint: 'कृपया सभी सेवाएं या दूसरा जिला चुनें।',
    resetFilters: 'सभी सेवाएं दिखाएं',
    updates: 'सूचनाएं',
    liveAvailability: 'सीधी उपलब्धता',
    readyForScheduling: 'बुकिंग के लिए तैयार मशीनें और मज़दूर',
    listView: 'सूची',
    mapView: 'नक्शा (Map)',
    tableService: 'सेवा',
    tableRate: 'दर',
    tableDistance: 'दूरी',
  },
  weather: {
    fieldWeather: 'खेत का मौसम',
    updated: 'अपडेट',
    rain: 'बारिश',
    wind: 'हवा',
    rh: 'नमी',
    unavailable: 'मौसम उपलब्ध नहीं',
    retry: 'फिर प्रयास करें',
  },
  bookingModal: {
    description: 'सेवा की जानकारी',
    provider: 'सेवा प्रदाता',
    serviceArea: 'क्षेत्र',
    equipmentSpecs: 'मशीन / टीम विवरण',
    licenceRef: 'लाइसेंस नंबर',
    farmerReviews: 'किसानों की समीक्षा',
    noReviews: 'अभी कोई समीक्षा नहीं है।',
    reportListing: 'शिकायत दर्ज करें',
    requiredDate: 'तारीख चुनें',
    preferredTime: 'समय दर्ज करें (AM / PM)',
    timeHour: 'घंटा',
    timeMinute: 'मिनट',
    farmLocation: 'आपका गांव / खेत स्थान',
    quantity: 'कितना',
    instructions: 'अतिरिक्त जानकारी (वैकल्पिक)',
    paymentMethod: 'भुगतान का तरीका',
    payOnSpotTitle: 'मौके पर भुगतान',
    payOnSpotDesc: 'काम पूरा होने के बाद नकद या UPI से दें',
    payOnlineTitle: 'ऑनलाइन भुगतान',
    payOnlineDesc: 'अभी ऑनलाइन भुगतान करें · रद्द होने पर रिफंड',
    payNowTest: 'ऑनलाइन भुगतान — रद्द होने पर रिफंड',
    estimatedTotal: 'कुल राशि',
    signInToBook: 'बुक करने के लिए लॉगिन करें',
    submitting: 'बुक हो रहा है...',
    submitBooking: 'बुकिंग पक्की करें',
    bookingSuccess: 'बुकिंग भेज दी गई है! मेरी बुकिंग में नक्शा देखें और काम पूरा होने के बाद रेटिंग दें।',
    viewBookings: 'मेरी बुकिंग देखें',
  },
  bookingsView: {
    title: 'मेरी बुकिंग',
    subtitle: 'नक्शे पर सेवा प्रदाता को देखें और काम पूरा होने के बाद रेटिंग दें।',
    active: 'चालू',
    completed: 'पूर्ण',
    cancelled: 'रद्द',
    noBookings: 'अभी कोई बुकिंग नहीं है',
    noBookingsHint: 'सेवाएं टैब से ट्रैक्टर, हार्वेस्टर या मज़दूर बुक करें।',
    browseServices: 'सेवाएं देखें',
    cancelBooking: 'रद्द करें',
    cancelling: 'रद्द हो रहा है...',
    payOnSpotLabel: 'मौके पर भुगतान',
    paidOnlineLabel: 'ऑनलाइन भुगतान',
    refundedLabel: 'रिफंड',
    stepRequested: 'अनुरोध',
    stepAccepted: 'स्वीकृत',
    stepStarted: 'शुरू',
    stepCompleted: 'पूर्ण',
    rateReview: 'रेटिंग और समीक्षा दें',
    reviewSubmitted: 'समीक्षा हो गई',
    readyToRateTitle: 'काम पूरा हुआ — रेटिंग दें',
    readyToRateHint: 'सेवा प्रदाता ने काम पूरा कर दिया है। अब अपनी रेटिंग दें।',
    statusPending: 'प्रदाता की स्वीकृति की प्रतीक्षा',
    statusAccepted: 'स्वीकृत',
    statusActive: 'काम शुरू हो गया',
    statusCompleted: 'पूर्ण',
    statusRejected: 'अस्वीकृत',
    statusCancelled: 'रद्द',
    ratingLabel: 'रेटिंग',
    reviewLabel: 'समीक्षा',
    reviewPlaceholder: 'अपना अनुभव लिखें...',
    cancelLabel: 'रद्द करें',
    submitLabel: 'जमा करें',
    savingLabel: 'सहेजा जा रहा है...',
    dateLabel: 'तारीख',
    locationLabel: 'स्थान',
  },
  providerView: {
    hubLabel: 'सेवा प्रदाता',
    subtitle: 'सरल शब्दों में अपनी मशीन या मज़दूर जोड़ें और किसानों की बुकिंग संभालें।',
    addService: 'सेवा जोड़ें',
    editProfile: 'प्रोफ़ाइल बदलें',
    activeListings: 'मेरी सेवाएं',
    pendingRequests: 'नए अनुरोध',
    upcomingJobs: 'चालू काम',
    completedEarnings: 'कुल कमाई',
    requestsTitle: 'किसानों के अनुरोध और काम',
    myListingsTitle: 'मेरी सेवाएं',
    accept: 'स्वीकार करें',
    reject: 'अस्वीकार करें',
    startService: 'काम शुरू करें',
    markCompleted: 'काम पूरा हुआ',
    activeTab: 'चालू',
    completedTab: 'पूर्ण',
    noActiveRequests: 'अभी कोई सक्रिय अनुरोध नहीं है। नीचे अपनी कृषि सेवा जोड़ें।',
    noCompletedJobs: 'अभी कोई काम पूरा नहीं हुआ है।',
    noServicesYet: 'अभी कोई सेवा नहीं जोड़ी गई है',
    noServicesHint: 'ट्रैक्टर, हार्वेस्टर, ड्रोन या खेत मज़दूर जोड़ने के लिए "सेवा जोड़ें" दबाएं।',
    availableStatus: 'उपलब्ध',
    busyStatus: 'व्यस्त',
    activeListingStatus: 'सक्रिय',
    suspendedListingStatus: 'एडमिन द्वारा रोका गया',
    farmerLabel: 'किसान',
    dateLabel: 'तारीख',
    locationLabel: 'स्थान',
    noteLabel: 'नोट',
    prepaidLabel: 'ऑनलाइन भुगतान',
    acceptedMsg: 'बुकिंग स्वीकार हो गई!',
    declinedMsg: 'बुकिंग अस्वीकार की गई।',
    startedMsg: 'काम शुरू हो गया।',
    completedMsg: 'काम पूरा हुआ! अब किसान रेटिंग दे सकते हैं।',
  },
  providerForm: {
    addTitle: 'कृषि सेवा जोड़ें',
    editTitle: 'कृषि सेवा बदलें',
    formSubtitle: 'किसानों को आसानी से समझ आने वाली सरल जानकारी भरें।',
    categoryLabel: 'सेवा का प्रकार',
    subcategoryLabel: 'काम का प्रकार',
    listingTitleLabel: 'सेवा का नाम (आम शब्द)',
    listingTitlePlaceholder: 'जैसे: ट्रैक्टर, हार्वेस्टर, खेत मज़दूर',
    priceLabel: 'दाम (₹)',
    unitLabel: 'दाम किस हिसाब से',
    locationHubLabel: 'क्षेत्र / जिला',
    descriptionLabel: 'सरल जानकारी',
    descriptionPlaceholder: 'आप क्या काम करते हैं और समय आसान शब्दों में लिखें...',
    visualLabel: 'फ़ोटो',
    availableCheckbox: 'अभी बुकिंग के लिए उपलब्ध है',
    cancelButton: 'रद्द करें',
    savingButton: 'सहेजा जा रहा है...',
    saveChangesButton: 'बदलाव सहेजें',
    publishButton: 'सेवा जोड़ें',
    perUnitLabels: {
      hour: 'प्रति घंटा',
      acre: 'प्रति एकड़',
      day: 'प्रति दिन',
      trip: 'प्रति ट्रिप',
      quintal: 'प्रति क्विंटल',
      kg: 'प्रति किलो',
      sample: 'प्रति सैंपल',
      fixed: 'तय शुल्क',
    },
    visualLabels: {
      tractor_hero: 'ट्रैक्टर फ़ोटो',
      harvester_field: 'हार्वेस्टर फ़ोटो',
      agri_drone: 'ड्रोन फ़ोटो',
      jcb_earthmover: 'जेसीबी फ़ोटो',
      soil_irrigation: 'मिट्टी जांच फ़ोटो',
      drip_irrigation: 'सिंचाई फ़ोटो',
      farm_labour: 'खेत मज़दूर फ़ोटो',
      cold_storage: 'कोल्ड स्टोरेज फ़ोटो',
      svg_seeds: 'बीज चित्र',
      svg_crops: 'फसल बिक्री चित्र',
      svg_cattle: 'पशु सेवा चित्र',
    },
    localizedSubcategories: {
      tractor: ['खेत जुताई', 'रोटावेटर जुताई', 'ज़मीन समतलीकरण', 'कृषि ढुलाई'],
      harvester: ['धान कटाई', 'गेहूं कटाई', 'गन्ना कटाई', 'मक्का कटाई'],
      jcb: ['खेत तालाब खुदाई', 'नाली खुदाई', 'ज़मीन सफाई', 'जल निकासी सफाई'],
      borewell: ['बोरवेल खुदाई', 'बोरवेल सफाई', 'पानी पंप सेटअप', 'पानी जांच'],
      drone: ['फसल छिड़काव', 'खाद छिड़काव', 'खेत जांच'],
      soil_testing: ['मिट्टी जांच', 'नमक और pH जांच', 'पानी जांच'],
      manpower: ['रोपाई दल', 'कटाई दल', 'बागवानी काम', 'निराई दल'],
      seeds: ['धान बीज', 'मक्का व बाजरा बीज', 'दाल व तिलहन बीज', 'सब्जी पौधे'],
      land_services: ['ज़मीन समतल', 'गहरी जुताई', 'मेड़ बनाना', 'खेत बाड़'],
      cold_storage: ['सब्जी व फल कोल्ड रूम', 'लंबे समय का कोल्ड रूम', 'सूखा गोदाम'],
      crop_sales: ['खेत से सीधी खरीद', 'फसल गुणवत्ता जांच', 'मंडी ढुलाई'],
      cattle_sales: ['पशु परिवहन', 'पशु स्वास्थ्य जांच', 'हरा चारा आपूर्ति'],
      irrigation: ['ड्रिप पाइप सेटअप', 'स्प्रिंकलर सेटअप', 'सोलर पानी पंप'],
      equipment_rental: ['पावर वीडर', 'थ्रेशर व कुट्टी मशीन', 'स्प्रेयर मशीन', 'मल्च शीट मशीन'],
    },
    localizedSpecs: {
      tractor: { specLabel: 'मशीन विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: 55 HP ट्रैक्टर' },
      harvester: { specLabel: 'मशीन विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: धान हार्वेस्टर' },
      jcb: { specLabel: 'मशीन विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: जेसीबी' },
      borewell: { specLabel: 'मशीन विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: 1,200 फीट बोरिंग मशीन' },
      drone: { specLabel: 'ड्रोन विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: 16 लीटर ड्रोन' },
      soil_testing: { specLabel: 'जांच विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: 2 दिन में रिपोर्ट' },
      manpower: { specLabel: 'टीम विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: 8 मज़दूर, 8 घंटे' },
      seeds: { specLabel: 'बीज विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: बढ़िया धान बीज' },
      land_services: { specLabel: 'काम विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: ट्रैक्टर लेवलर' },
      cold_storage: { specLabel: 'स्टोरेज विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: 2°C से 8°C' },
      crop_sales: { specLabel: 'गाड़ी विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: 10 टन ट्रक' },
      cattle_sales: { specLabel: 'गाड़ी विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: सुरक्षित पशु वाहन' },
      irrigation: { specLabel: 'विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: पूरा ड्रिप पाइप सेटअप' },
      equipment_rental: { specLabel: 'मशीन विवरण (वैकल्पिक)', specPlaceholder: 'जैसे: पावर वीडर' },
    },
  },
  profileModal: {
    accountTitle: 'प्रोफ़ाइल',
    signInTitle: 'villageAgriConnect में लॉगिन करें',
    adminBadge: 'एडमिनिस्ट्रेटर',
    signInDesc: 'कृषि सेवा बुक करने या अपनी मशीन जोड़ने के लिए Google से लॉगिन करें।',
    continueGoogle: 'Google के साथ जारी रखें',
    primaryRole: 'डैशबोर्ड चुनें',
    farmerRole: 'किसान',
    providerRole: 'सेवा प्रदाता',
    fullName: 'पूरा नाम',
    phoneNumber: 'फोन नंबर',
    farmingRegion: 'क्षेत्र / जिला',
    preferredLanguage: 'पसंदीदा भाषा',
    villageAddress: 'गांव / पता',
    addressPlaceholder: 'गांव या पता',
    providerDetailsHeading: 'सेवा प्रदाता का नाम',
    businessName: 'व्यापार / मशीन का नाम (वैकल्पिक)',
    businessPlaceholder: 'जैसे: कावेरी ट्रैक्टर सेवा',
    signOut: 'लॉगआउट',
    saving: 'सहेजा जा रहा है...',
    saveProfile: 'प्रोफ़ाइल सहेजें',
    notificationsTitle: 'सूचनाएं',
    noNotifications: 'अभी कोई नया अपडेट नहीं है।',
    myDetailsTitle: 'मेरा विवरण',
    editDetails: 'विवरण बदलें',
    cancelEdit: 'वापस',
    emailLabel: 'ईमेल',
    notProvided: 'नहीं दिया',
    clearBookings: 'बुकिंग 0 पर रीसेट करें',
    clearingBookings: 'हटाया जा रहा है...',
    bookingsClearedMsg: 'सभी टेस्ट बुकिंग हटाकर 0 कर दी गई हैं।',
  },
  mapTracking: {
    trackOnMap: 'नक्शा दिखाएं',
    hideMap: 'नक्शा छुपाएं',
    liveTrackingTitle: 'सेवा प्रदाता की लोकेशन',
    providerSharingActive: 'प्रदाता की लोकेशन चालू है',
    providerSharingWaiting: 'प्रदाता ने अभी लोकेशन चालू नहीं की है',
    shareMyGps: 'अपनी लोकेशन साझा करें',
    sharingGpsNow: 'लोकेशन चालू · बंद करने के लिए दबाएं',
    moveCloserDemo: 'पास आएं',
    stopSharing: 'रोकें',
    useFieldGps: 'मेरे खेत की लोकेशन चुनें',
    providerPinLabel: 'सेवा प्रदाता',
    farmerPinLabel: 'आपका खेत',
    routeDistance: 'दूरी',
    routeEta: 'अनुमानित समय',
    calculatingRoute: 'रास्ता देखा जा रहा है...',
    mapLoading: 'नक्शा लोड हो रहा है...',
    mapUnavailable: 'अभी नक्शा उपलब्ध नहीं है।',
    servicesMapTitle: 'नज़दीकी सेवाओं का नक्शा',
    servicesMapHint: 'दाम देखने और बुक करने के लिए हरे पिन पर दबाएं।',
    gpsUpdatedNote: 'रास्ते में हैं',
    movedCloserNote: 'करीब आ रहे हैं',
    stoppedSharingNote: 'लोकेशन बंद',
  },
  categories: {
    tractor: 'ट्रैक्टर',
    harvester: 'हार्वेस्टर',
    jcb: 'जेसीबी',
    borewell: 'बोरवेल',
    drone: 'ड्रोन',
    soil_testing: 'मिट्टी जांच',
    manpower: 'खेत मज़दूर',
    seeds: 'बीज',
    land_services: 'ज़मीन तैयारी',
    cold_storage: 'कोल्ड स्टोरेज',
    crop_sales: 'फसल बिक्री',
    cattle_sales: 'पशु सेवा',
    irrigation: 'सिंचाई',
    equipment_rental: 'औज़ार किराया',
  },
  shortServiceNames: {
    tractor: 'ट्रैक्टर',
    harvester: 'हार्वेस्टर',
    jcb: 'जेसीबी',
    borewell: 'बोरवेल',
    drone: 'ड्रोन',
    soil_testing: 'मिट्टी जांच',
    manpower: 'खेत मज़दूर',
    seeds: 'बीज',
    land_services: 'ज़मीन तैयारी',
    cold_storage: 'कोल्ड स्टोरेज',
    crop_sales: 'फसल बिक्री',
    cattle_sales: 'पशु सेवा',
    irrigation: 'सिंचाई',
    equipment_rental: 'कृषि औज़ार',
  },
  priceUnits: {
    hour: 'घंटा',
    acre: 'एकड़',
    day: 'दिन',
    trip: 'ट्रिप',
    quintal: 'क्विंटल',
    kg: 'किलो',
    sample: 'सैंपल',
    fixed: 'तय दर',
  },
};

const TE: TranslationBundle = {
  login: {
    kicker: 'విలేజ్ అగ్రికనెక్ట్ మార్కెట్',
    headline: 'మీ వ్యవసాయ డ్యాష్‌బోర్డ్‌లోకి వెళ్ళడానికి లాగిన్ అవ్వండి',
    subtitle: 'రైతులు యంత్రాలు మరియు కూలీలను బుక్ చేయడానికి, సేవా ప్రదాతలు అభ్యర్థనలను నిర్వహించడానికి సులభ వేదిక.',
    farmerTitle: 'రైతు',
    farmerDesc: 'ట్రాక్టర్, హార్వెస్టర్, డ్రోన్, కూలీలు, మట్టి పరీక్ష మరియు కోల్డ్ స్టోరేజ్ బుక్ చేయండి.',
    providerTitle: 'సేవా ప్రదాత',
    providerDesc: 'మీ యంత్రాలు లేదా బృందాన్ని జోడించండి, బుకింగ్‌లు అంగీకరించండి.',
    signInButton: 'Google తో లాగిన్ అవ్వండి',
    signingIn: 'లాగిన్ అవుతోంది...',
    secureHint: 'రైతు మరియు సేవా ప్రదాత డ్యాష్‌బోర్డ్‌ల మధ్య ఎప్పుడైనా మారవచ్చు.',
    chooseRoleTitle: 'మీ డ్యాష్‌బోర్డ్ ఎంచుకోండి',
    chooseRoleSubtitle: 'పై ట్యాబ్ ద్వారా మీరు ఎప్పుడైనా రైతు మరియు సేవా ప్రదాత మధ్య మారవచ్చు.',
    yourName: 'పూర్తి పేరు',
    phoneLabel: 'ఫోన్ నంబర్',
    districtLabel: 'జిల్లా / ప్రాంతం',
    villageLabel: 'గ్రామం / చిరునామా',
    businessLabel: 'వ్యాపారం / యంత్రం పేరు',
    enterDashboard: 'డ్యాష్‌బోర్డ్ తెరవండి',
    entering: 'తెరుస్తోంది...',
    signOut: 'లాగౌట్',
    phoneInputPlaceholder: '10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి',
    sendOtpButton: 'OTP పంపండి',
    otpLabel: '6 అంకెల OTP నమోదు చేయండి',
    otpSentHint: 'టెస్ట్ OTP',
    autoFillOtp: 'OTP నింపండి',
    verifyOtpButton: 'నిర్ధారించి కొనసాగండి',
    changePhone: 'నంబర్ మార్చండి',
    resendOtp: 'మళ్ళీ OTP పంపండి',
    invalidPhoneError: 'దయచేసి సరైన 10 అంకెల ఫోన్ నంబర్ నమోదు చేయండి.',
    invalidOtpError: 'దయచేసి పైన చూపిన 6 అంకెల OTP నమోదు చేయండి.',
    orDivider: 'లేదా',
    loginRolePrompt: 'నేను ఇలా లాగిన్ అవుతున్నాను',
  },
  nav: {
    marketplace: 'రైతు',
    findServices: 'సేవలు',
    bookings: 'నా బుకింగ్‌లు',
    providerHub: 'సేవా ప్రదాత',
    adminConsole: 'అడ్మిన్',
    myAccount: 'ప్రొఫైల్',
    signIn: 'లాగిన్',
    listService: 'సేవను జోడించండి',
  },
  marketplace: {
    welcomeBack: 'నమస్తే',
    marketplaceSubtitle: 'వ్యవసాయ సేవల మార్కెట్',
    heroHeadline: 'మీ పొలం దగ్గర వ్యవసాయ యంత్రాలు మరియు కూలీలను కనుగొనండి',
    heroBody: 'ధరలను పోల్చి ట్రాక్టర్, హార్వెస్టర్, డ్రోన్, వ్యవసాయ కూలీలు మరియు కోల్డ్ స్టోరేజ్ సులభంగా బుక్ చేసుకోండి.',
    heroKicker: 'సులభ రైతు బుకింగ్',
    heroBadge: 'నమ్మకమైన స్థానిక సేవలు',
    searchPlaceholder: 'ట్రాక్టర్, హార్వెస్టర్, డ్రోన్, కూలీలు వెతకండి...',
    statCategories: 'సేవా రకాలు',
    statResponse: 'సమాధాన సమయం',
    statVerified: 'ధృవీకరించిన సేవలు',
    browseByCategory: 'సేవను ఎంచుకోండి',
    listingsShown: 'సేవలు ఉన్నాయి',
    allCategories: 'అన్ని సేవలు',
    filters: 'ఫిల్టర్',
    allDistricts: 'అన్ని జిల్లాలు',
    nearestFirst: 'దగ్గరవి ముందు',
    priceLowHigh: 'తక్కువ ధర',
    priceHighLow: 'ఎక్కువ ధర',
    highestRated: 'ఉత్తమ రేటింగ్',
    availableToday: 'ఇప్పుడు అందుబాటులో',
    compare: 'పోల్చండి',
    selected: 'ఎంచుకున్నారు',
    bookNow: 'బుక్ చేయండి',
    available: 'అందుబాటులో',
    busy: 'బిజీగా ఉంది',
    verified: 'ధృవీకరించబడింది',
    newListing: 'కొత్తది',
    noMatches: 'సేవలు కనుగొనబడలేదు',
    noMatchesHint: 'అన్ని సేవలు లేదా మరొక జిల్లాను ఎంచుకోండి.',
    resetFilters: 'అన్ని సేవలు చూపించు',
    updates: 'సూచనలు',
    liveAvailability: 'ప్రస్తుత అందుబాటు',
    readyForScheduling: 'బుకింగ్‌కు సిద్ధంగా ఉన్న యంత్రాలు మరియు కూలీలు',
    listView: 'జాబితా',
    mapView: 'మ్యాప్ (Map)',
    tableService: 'సేవ',
    tableRate: 'ధర',
    tableDistance: 'దూరం',
  },
  weather: {
    fieldWeather: 'పొలం వాతావరణం',
    updated: 'నవీకరణ',
    rain: 'వర్షం',
    wind: 'గాలి',
    rh: 'తేమ',
    unavailable: 'వాతావరణం అందుబాటులో లేదు',
    retry: 'మళ్ళీ ప్రయత్నించండి',
  },
  bookingModal: {
    description: 'సేవా వివరాలు',
    provider: 'సేవా ప్రదాత',
    serviceArea: 'ప్రాంతం',
    equipmentSpecs: 'యంత్రం / బృందం వివరాలు',
    licenceRef: 'లైసెన్స్ సంఖ్య',
    farmerReviews: 'రైతుల సమీక్షలు',
    noReviews: 'ఇంకా సమీక్షలు లేవు.',
    reportListing: 'ఫిర్యాదు చేయండి',
    requiredDate: 'తేదీ ఎంచుకోండి',
    preferredTime: 'సమయం నమోదు చేయండి (AM / PM)',
    timeHour: 'గంట',
    timeMinute: 'నిమిషం',
    farmLocation: 'మీ గ్రామం / పొలం స్థలం',
    quantity: 'ఎన్ని',
    instructions: 'అదనపు సూచనలు (ఐచ్ఛికం)',
    paymentMethod: 'చెల్లింపు విధానం',
    payOnSpotTitle: 'అక్కడికక్కడే చెల్లింపు',
    payOnSpotDesc: 'పని పూర్తయ్యాక నగదు లేదా UPI ద్వారా చెల్లించండి',
    payOnlineTitle: 'ఆన్‌లైన్ చెల్లింపు',
    payOnlineDesc: 'ఇప్పుడే ఆన్‌లైన్‌లో చెల్లించండి · రద్దు చేస్తే రిఫండ్',
    payNowTest: 'ఆన్‌లైన్ చెల్లింపు — రద్దు చేస్తే రిఫండ్',
    estimatedTotal: 'మొత్తం ధర',
    signInToBook: 'బుక్ చేయడానికి లాగిన్ అవ్వండి',
    submitting: 'బుక్ అవుతోంది...',
    submitBooking: 'బుకింగ్ నిర్ధారించండి',
    bookingSuccess: 'బుకింగ్ పంపబడింది! నా బుకింగ్‌లలో మ్యాప్ ద్వారా ప్రదాతను చూసి, పని పూర్తయ్యాక రేటింగ్ ఇవ్వండి.',
    viewBookings: 'నా బుకింగ్‌లు చూడండి',
  },
  bookingsView: {
    title: 'నా బుకింగ్‌లు',
    subtitle: 'మ్యాప్‌లో సేవా ప్రదాతను చూసి, పని పూర్తయ్యాక రేటింగ్ ఇవ్వండి.',
    active: 'చురుకుగా',
    completed: 'పూర్తయినవి',
    cancelled: 'రద్దయినవి',
    noBookings: 'ఇంకా బుకింగ్‌లు లేవు',
    noBookingsHint: 'సేవలు నుండి ట్రాక్టర్, హార్వెస్టర్ లేదా కూలీలను బుక్ చేయండి.',
    browseServices: 'సేవలను చూడండి',
    cancelBooking: 'రద్దు చేయండి',
    cancelling: 'రద్దవుతోంది...',
    payOnSpotLabel: 'అక్కడికక్కడే చెల్లింపు',
    paidOnlineLabel: 'ఆన్‌లైన్ చెల్లింపు',
    refundedLabel: 'రిఫండ్',
    stepRequested: 'అభ్యర్థన',
    stepAccepted: 'ఆమోదించారు',
    stepStarted: 'ప్రారంభం',
    stepCompleted: 'పూర్తయింది',
    rateReview: 'రేటింగ్ & సమీక్ష ఇవ్వండి',
    reviewSubmitted: 'సమీక్ష పూర్తయింది',
    readyToRateTitle: 'పని పూర్తయింది — రేటింగ్ ఇవ్వండి',
    readyToRateHint: 'సేవా ప్రదాత పని పూర్తి చేశారు. ఇప్పుడు మీ రేటింగ్ ఇవ్వండి.',
    statusPending: 'ప్రదాత ఆమోదం కోసం వేచి ఉంది',
    statusAccepted: 'ఆమోదించబడింది',
    statusActive: 'పని ప్రారంభమైంది',
    statusCompleted: 'పూర్తయింది',
    statusRejected: 'తిరస్కరించబడింది',
    statusCancelled: 'రద్దయింది',
    ratingLabel: 'రేటింగ్',
    reviewLabel: 'సమీక్ష',
    reviewPlaceholder: 'మీ అనుభవాన్ని రాయండి...',
    cancelLabel: 'రద్దు',
    submitLabel: 'సమర్పించండి',
    savingLabel: 'సేవ్ అవుతోంది...',
    dateLabel: 'తేదీ',
    locationLabel: 'స్థలం',
  },
  providerView: {
    hubLabel: 'సేవా ప్రదాత',
    subtitle: 'సాధారణ పదాలలో మీ యంత్రాలు లేదా కూలీలను జోడించి బుకింగ్‌లను నిర్వహించండి.',
    addService: 'సేవ జోడించండి',
    editProfile: 'ప్రొఫైల్ మార్చండి',
    activeListings: 'నా సేవలు',
    pendingRequests: 'కొత్త అభ్యర్థనలు',
    upcomingJobs: 'చురుకైన పనులు',
    completedEarnings: 'మొత్తం ఆదాయం',
    requestsTitle: 'రైతుల అభ్యర్థనలు మరియు పనులు',
    myListingsTitle: 'నా సేవల జాబితా',
    accept: 'అంగీకరించండి',
    reject: 'తిరస్కరించండి',
    startService: 'పని ప్రారంభించండి',
    markCompleted: 'పని పూర్తయింది',
    activeTab: 'చురుకుగా',
    completedTab: 'పూర్తయినవి',
    noActiveRequests: 'ప్రస్తుతం చురుకైన అభ్యర్థనలు లేవు. కింద మీ వ్యవసాయ సేవలను జోడించండి.',
    noCompletedJobs: 'ఇంకా పనులు పూర్తి కాలేదు.',
    noServicesYet: 'ఇంకా సేవలు జోడించలేదు',
    noServicesHint: 'ట్రాక్టర్, హార్వెస్టర్, డ్రోన్ లేదా కూలీలను జోడించడానికి "సేవ జోడించండి" క్లిక్ చేయండి.',
    availableStatus: 'అందుబాటులో',
    busyStatus: 'బిజీ',
    activeListingStatus: 'చురుకుగా',
    suspendedListingStatus: 'అడ్మిన్ ద్వారా నిలిపివేయబడింది',
    farmerLabel: 'రైతు',
    dateLabel: 'తేదీ',
    locationLabel: 'స్థలం',
    noteLabel: 'సూచన',
    prepaidLabel: 'ఆన్‌లైన్ చెల్లింపు',
    acceptedMsg: 'బుకింగ్ అంగీకరించబడింది!',
    declinedMsg: 'బుకింగ్ తిరస్కరించబడింది.',
    startedMsg: 'పని ప్రారంభమైంది.',
    completedMsg: 'పని పూర్తయింది! రైతు ఇప్పుడు రేటింగ్ ఇవ్వవచ్చు.',
  },
  providerForm: {
    addTitle: 'వ్యవసాయ సేవ జోడించండి',
    editTitle: 'వ్యవసాయ సేవ మార్చండి',
    formSubtitle: 'రైతులకు సులభంగా అర్థమయ్యే సాధారణ వివరాలను నమోదు చేయండి.',
    categoryLabel: 'సేవ రకం',
    subcategoryLabel: 'పని రకం',
    listingTitleLabel: 'సేవ పేరు (సాధారణ పదం)',
    listingTitlePlaceholder: 'ఉదా: ట్రాక్టర్, హార్వెస్టర్, వ్యవసాయ కూలీలు',
    priceLabel: 'ధర (₹)',
    unitLabel: 'ధర యూనిట్',
    locationHubLabel: 'ప్రాంతం / జిల్లా',
    descriptionLabel: 'సరళమైన వివరణ',
    descriptionPlaceholder: 'మీరు చేసే పని మరియు సమయాన్ని సాధారణ పదాలలో రాయండి...',
    visualLabel: 'ఫోటో',
    availableCheckbox: 'ఇప్పుడు బుకింగ్‌కు అందుబాటులో ఉంది',
    cancelButton: 'రద్దు చేయండి',
    savingButton: 'సేవ్ అవుతోంది...',
    saveChangesButton: 'మార్పులు సేవ్ చేయండి',
    publishButton: 'సేవను ప్రచురించండి',
    perUnitLabels: {
      hour: 'గంటకు',
      acre: 'ఎకరానికి',
      day: 'రోజుకు',
      trip: 'ట్రిప్‌కు',
      quintal: 'క్వింటాల్‌కు',
      kg: 'కిలోకు',
      sample: 'నమూనాకు',
      fixed: 'స్థిర ధర',
    },
    visualLabels: {
      tractor_hero: 'ట్రాక్టర్ ఫోటో',
      harvester_field: 'హార్వెస్టర్ ఫోటో',
      agri_drone: 'డ్రోన్ ఫోటో',
      jcb_earthmover: 'జేసీబీ ఫోటో',
      soil_irrigation: 'మట్టి పరీక్ష ఫోటో',
      drip_irrigation: 'నీటిపారుదల ఫోటో',
      farm_labour: 'వ్యవసాయ కూలీల ఫోటో',
      cold_storage: 'కోల్డ్ స్టోరేజ్ ఫోటో',
      svg_seeds: 'విత్తనాల చిత్రం',
      svg_crops: 'పంట అమ్మకం చిత్రం',
      svg_cattle: 'పశువుల చిత్రం',
    },
    localizedSubcategories: {
      tractor: ['పొలం దున్నడం', 'రొటావేటర్ పని', 'భూమి సమం చేయడం', 'పంట రవాణా'],
      harvester: ['వరి కోత', 'గోధుమ కోత', 'చెరకు కోత', 'మొక్కజొన్న కోత'],
      jcb: ['కుంట తవ్వకం', 'కాలువ తవ్వకం', 'భూమి శుభ్రం', 'నీటి కాలువ శుభ్రం'],
      borewell: ['బోర్‌వెల్ తవ్వకం', 'బోర్‌వెల్ శుభ్రం', 'మోటార్ బిగింపు', 'నీటి పరీక్ష'],
      drone: ['పంట మందు పిచికారీ', 'ఎరువుల పిచికారీ', 'పొలం పరిశీలన'],
      soil_testing: ['మట్టి పరీక్ష', 'ఉప్పు & pH పరీక్ష', 'నీటి నాణ్యత పరీక్ష'],
      manpower: ['నాట్లు వేసే బృందం', 'కోతల బృందం', 'తోట పని', 'కలుపు తీసే బృందం'],
      seeds: ['వరి విత్తనాలు', 'మొక్కజొన్న విత్తనాలు', 'పప్పు దినుసు విత్తనాలు', 'కూరగాయల నారు'],
      land_services: ['భూమి సమం', 'లోతు దుక్కి', 'గట్లు వేయడం', 'పొలం కంచె'],
      cold_storage: ['కూరగాయలు & పండ్ల కోల్డ్ రూమ్', 'దీర్ఘకాలిక కోల్డ్ రూమ్', 'పొడి నిల్వ గిడ్డంగి'],
      crop_sales: ['పొలం నుండే కొనుగోలు', 'పంట నాణ్యత పరీక్ష', 'మార్కెట్ రవాణా'],
      cattle_sales: ['పశువుల రవాణా', 'పశు ఆరోగ్య పరీక్ష', 'పచ్చి మేత సరఫరా'],
      irrigation: ['డ్రిప్ పైపు అమరిక', 'స్ప్రింక్లర్ అమరిక', 'సోలార్ వాటర్ పంప్'],
      equipment_rental: ['పవర్ వీడర్', 'నూర్పిడి యంత్రం', 'స్ప్రేయర్ యంత్రం', 'మల్చ్ షీట్ యంత్రం'],
    },
    localizedSpecs: {
      tractor: { specLabel: 'యంత్రం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: 55 HP ట్రాక్టర్' },
      harvester: { specLabel: 'యంత్రం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: వరి హార్వెస్టర్' },
      jcb: { specLabel: 'యంత్రం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: జేసీబీ' },
      borewell: { specLabel: 'యంత్రం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: 1,200 అడుగుల బోరింగ్ యంత్రం' },
      drone: { specLabel: 'డ్రోన్ వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: 16 లీటర్ల డ్రోన్' },
      soil_testing: { specLabel: 'పరీక్ష వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: 2 రోజుల్లో నివేదిక' },
      manpower: { specLabel: 'బృందం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: 8 మంది కూలీలు, 8 గంటలు' },
      seeds: { specLabel: 'విత్తన వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: శుభ్రమైన వరి విత్తనాలు' },
      land_services: { specLabel: 'పని వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: ట్రాక్టర్ లెవెలర్' },
      cold_storage: { specLabel: 'స్టోరేజ్ వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: 2°C నుండి 8°C' },
      crop_sales: { specLabel: 'వాహనం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: 10 టన్నుల లారీ' },
      cattle_sales: { specLabel: 'వాహనం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: పశు రవాణా వాహనం' },
      irrigation: { specLabel: 'వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: పూర్తి డ్రిప్ పైపు అమరిక' },
      equipment_rental: { specLabel: 'యంత్రం వివరాలు (ఐచ్ఛికం)', specPlaceholder: 'ఉదా: పవర్ వీడర్' },
    },
  },
  profileModal: {
    accountTitle: 'ప్రొఫైల్',
    signInTitle: 'villageAgriConnect లోకి లాగిన్ అవ్వండి',
    adminBadge: 'అడ్మినిస్ట్రేటర్',
    signInDesc: 'వ్యవసాయ సేవలను బుక్ చేయడానికి లేదా మీ యంత్రాలను జోడించడానికి Google తో లాగిన్ అవ్వండి.',
    continueGoogle: 'Google తో కొనసాగండి',
    primaryRole: 'డ్యాష్‌బోర్డ్ ఎంచుకోండి',
    farmerRole: 'రైతు',
    providerRole: 'సేవా ప్రదాత',
    fullName: 'పూర్తి పేరు',
    phoneNumber: 'ఫోన్ నంబర్',
    farmingRegion: 'ప్రాంతం / జిల్లా',
    preferredLanguage: 'నచ్చిన భాష',
    villageAddress: 'గ్రామం / చిరునామా',
    addressPlaceholder: 'గ్రామం లేదా గుర్తు',
    providerDetailsHeading: 'సేవా ప్రదాత పేరు',
    businessName: 'వ్యాపారం / యంత్రం పేరు (ఐచ్ఛికం)',
    businessPlaceholder: 'ఉదా: కావేరి ట్రాక్టర్ సేవలు',
    signOut: 'లాగౌట్',
    saving: 'సేవ్ అవుతోంది...',
    saveProfile: 'ప్రొఫైల్ సేవ్ చేయండి',
    notificationsTitle: 'సూచనలు',
    noNotifications: 'ఇంకా కొత్త అప్‌డేట్లు లేవు.',
    myDetailsTitle: 'నా వివరాలు',
    editDetails: 'వివరాలు మార్చండి',
    cancelEdit: 'వెనుకకు',
    emailLabel: 'ఇమెయిల్',
    notProvided: 'ఇవ్వలేదు',
    clearBookings: 'బుకింగ్‌లను 0కి రీసెట్ చేయండి',
    clearingBookings: 'తొలగిస్తోంది...',
    bookingsClearedMsg: 'అన్ని టెస్ట్ బుకింగ్‌లు క్లియర్ అయ్యాయి (0).',
  },
  mapTracking: {
    trackOnMap: 'మ్యాప్ చూపించు',
    hideMap: 'మ్యాప్ దాచండి',
    liveTrackingTitle: 'సేవా ప్రదాత లొకేషన్',
    providerSharingActive: 'ప్రదాత లొకేషన్ ఆన్‌లో ఉంది',
    providerSharingWaiting: 'ప్రదాత ఇంకా లొకేషన్ ఆన్ చేయలేదు',
    shareMyGps: 'నా లొకేషన్ షేర్ చేయండి',
    sharingGpsNow: 'లొకేషన్ ఆన్ · ఆపడానికి నొక్కండి',
    moveCloserDemo: 'దగ్గరకు జరపండి',
    stopSharing: 'ఆపండి',
    useFieldGps: 'నా పొలం లొకేషన్ సెట్ చేయండి',
    providerPinLabel: 'సేవా ప్రదాత',
    farmerPinLabel: 'మీ పొలం',
    routeDistance: 'దూరం',
    routeEta: 'అంచనా సమయం',
    calculatingRoute: 'దారి చూస్తోంది...',
    mapLoading: 'మ్యాప్ లోడ్ అవుతోంది...',
    mapUnavailable: 'ప్రస్తుతం మ్యాప్ అందుబాటులో లేదు.',
    servicesMapTitle: 'దగ్గరలోని సేవల మ్యాప్',
    servicesMapHint: 'ధర చూడటానికి మరియు బుక్ చేయడానికి ఆకుపచ్చ పిన్ నొక్కండి.',
    gpsUpdatedNote: 'దారిలో ఉన్నారు',
    movedCloserNote: 'దగ్గరకు వస్తున్నారు',
    stoppedSharingNote: 'లొకేషన్ ఆపబడింది',
  },
  categories: {
    tractor: 'ట్రాక్టర్',
    harvester: 'హార్వెస్టర్',
    jcb: 'జేసీబీ',
    borewell: 'బోర్‌వెల్',
    drone: 'డ్రోన్',
    soil_testing: 'మట్టి పరీక్ష',
    manpower: 'వ్యవసాయ కూలీలు',
    seeds: 'విత్తనాలు',
    land_services: 'భూమి తయారీ',
    cold_storage: 'కోల్డ్ స్టోరేಜ್',
    crop_sales: 'పంట అమ్మకం',
    cattle_sales: 'పశువుల సేవ',
    irrigation: 'నీటిపారుదల',
    equipment_rental: 'పరికరాల అద్దె',
  },
  shortServiceNames: {
    tractor: 'ట్రాక్టర్',
    harvester: 'హార్వెస్టర్',
    jcb: 'జేసీబీ',
    borewell: 'బోర్‌వెల్',
    drone: 'డ్రోన్',
    soil_testing: 'మట్టి పరీక్ష',
    manpower: 'వ్యవసాయ కూలీలు',
    seeds: 'విత్తనాలు',
    land_services: 'భూమి తయారీ',
    cold_storage: 'కోల్డ్ స్టోరేಜ್',
    crop_sales: 'పంట అమ్మకం',
    cattle_sales: 'పశువుల సేవ',
    irrigation: 'నీటిపారుదల',
    equipment_rental: 'పరికరాలు',
  },
  priceUnits: {
    hour: 'గంట',
    acre: 'ఎకరం',
    day: 'రోజు',
    trip: 'ట్రిప్',
    quintal: 'క్వింటాల్',
    kg: 'కిలో',
    sample: 'నమూనా',
    fixed: 'స్థిర ధర',
  },
};

export const TRANSLATIONS: Record<PreferredLanguage, TranslationBundle> = {
  English: EN,
  Kannada: KN,
  Hindi: HI,
  Telugu: TE,
};

export const LANGUAGE_LABELS: Record<PreferredLanguage, string> = {
  English: 'English',
  Kannada: 'ಕನ್ನಡ (Kannada)',
  Hindi: 'हिन्दी (Hindi)',
  Telugu: 'తెలుగు (Telugu)',
};
