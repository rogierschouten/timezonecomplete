// timezonecomplete does not use crypto. The real crypto-browserify depends on 'elliptic', for which
// no version without known vulnerabilities exists, so package.json overrides it with this stub.
throw new Error("crypto is not available in this bundle, see stubs/crypto-browserify");
