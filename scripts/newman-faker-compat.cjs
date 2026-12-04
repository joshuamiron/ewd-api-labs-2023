const Module = require('node:module');

const originalLoad = Module._load;

// Postman Collection 4 expects Faker's legacy namespaces.
const legacyNamespaces = {
  address: {
    target: 'location',
    methods: {
      streetName: 'street'
    }
  },
  phone: {
    target: 'phone',
    methods: {
      phoneNumber: 'number',
      phoneNumberFormat: 'number'
    }
  },
  datatype: {
    methods: {
      number: 'number.int',
      uuid: 'string.uuid'
    }
  },
  random: {
    methods: {
      arrayElement: 'helpers.arrayElement',
      word: 'word.sample',
      alphaNumeric: 'string.alphanumeric'
    }
  },
  commerce: {
    target: 'commerce',
    methods: {
      color: 'color.human'
    }
  },
  company: {
    target: 'company',
    methods: {
      companyName: 'name',
      companySuffix: faker => () => faker.helpers.arrayElement([
        'and Sons',
        'LLC',
        'Ltd.',
        'Inc.',
        'Group'
      ]),
      bs: 'buzzPhrase',
      bsAdjective: 'buzzAdjective',
      bsBuzz: 'buzzVerb',
      bsNoun: 'buzzNoun'
    }
  },
  finance: {
    target: 'finance',
    methods: {
      account: 'accountNumber',
      mask: faker => () => faker.finance.accountNumber(4)
    }
  },
  image: {
    target: 'image',
    methods: {
      imageUrl: 'url',
      abstract: 'urlPicsumPhotos',
      animals: 'urlPicsumPhotos',
      business: 'urlPicsumPhotos',
      cats: 'urlPicsumPhotos',
      city: 'urlPicsumPhotos',
      food: 'urlPicsumPhotos',
      nightlife: 'urlPicsumPhotos',
      fashion: 'urlPicsumPhotos',
      people: 'urlPicsumPhotos',
      nature: 'urlPicsumPhotos',
      sports: 'urlPicsumPhotos',
      transport: 'urlPicsumPhotos'
    }
  },
  internet: {
    target: 'internet',
    methods: {
      userName: 'username',
      color: 'color.rgb'
    }
  },
  name: {
    target: 'person',
    methods: {
      findName: 'fullName'
    }
  }
};

function getPath(target, path) {
  const parts = path.split('.');
  const property = parts.pop();
  const parent = parts.reduce((value, part) => value?.[part], target);
  const value = parent?.[property];

  return typeof value === 'function' ? value.bind(parent) : value;
}

function adaptFaker(faker) {
  return new Proxy(faker, {
    get(target, namespace, receiver) {
      if (typeof namespace !== 'string' || !legacyNamespaces[namespace]) {
        return Reflect.get(target, namespace, receiver);
      }

      const config = legacyNamespaces[namespace];
      const targetPath = config.target || namespace;
      const namespaceTarget = getPath(target, targetPath);

      return new Proxy(namespaceTarget || {}, {
        get(namespaceObject, method, namespaceReceiver) {
          if (typeof method !== 'string') {
            return Reflect.get(namespaceObject, method, namespaceReceiver);
          }

          const mappedMethod = config.methods?.[method];
          if (typeof mappedMethod === 'function') {
            return mappedMethod(target);
          }

          const methodPath = mappedMethod
            ? mappedMethod.includes('.') ? mappedMethod : `${targetPath}.${mappedMethod}`
            : `${targetPath}.${method}`;
          return getPath(target, methodPath);
        }
      });
    }
  });
}

Module._load = function (request, parent, isMain) {
  const exports = originalLoad.call(this, request, parent, isMain);

  if (request !== '@faker-js/faker/locale/en') {
    return exports;
  }

  if (!exports.faker) {
    throw new Error('Expected the patched @faker-js/faker locale module to export faker.');
  }

  return adaptFaker(exports.faker);
};
