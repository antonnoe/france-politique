const config = {
  poweredByHeader: false,
  async headers() {
    return [{source:"/:path*",headers:[
      {key:"Content-Security-Policy",value:"frame-ancestors 'self' https://infofrankrijk.com https://www.infofrankrijk.com https://infopoche.fr https://www.infopoche.fr"},
      {key:"X-Content-Type-Options",value:"nosniff"},
      {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"}
    ]}];
  }
};
export default config;
