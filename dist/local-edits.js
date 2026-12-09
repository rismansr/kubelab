// Identify fields copied from the original lessons when a learner saved an edit.
const previousLessonFields = {
  "0-0": [
    "4:fe6zsd",
    "96:1hyj77x",
    "23:1cvp9xc",
    "132:xwzsg5",
    "44:153lo1m",
    "44:1goz9gm",
    "44:t6co0s",
    "95:fcjg57"
  ],
  "0-1": [
    "10:gp4e4g",
    "77:tdwpv2",
    "32:1msgkac",
    "51:1vrobfj",
    "64:1xuxxjw",
    "36:hd99xu",
    "57:sqnr7",
    "84:atjgns"
  ],
  "0-2": [
    "16:1syeldc",
    "102:1mrliq5",
    "31:qfvyi",
    "43:1m0za99",
    "69:wfxbgm",
    "27:16ul6ms",
    "44:17ngvkn",
    "76:o14968"
  ],
  "0-3": [
    "34:1a59fk8",
    "153:p77epk",
    "28:ips5r7",
    "136:ozo1d2",
    "127:9jmug1",
    "45:1uk7sp9",
    "88:ji00g4",
    "107:hnr3z9"
  ],
  "0-4": [
    "27:lsb314",
    "134:1x3edm8",
    "34:qrpo7i",
    "120:18wice4",
    "138:xgqch6",
    "43:lc3ujj",
    "86:1p3y7ul",
    "129:k3b17k"
  ],
  "0-5": [
    "23:vn60hx",
    "131:i0iwm3",
    "35:1r4wdxu",
    "93:yfnb2j",
    "178:2lv9lk",
    "105:niklzv",
    "114:ybqhc",
    "88:4d6w2c"
  ],
  "0-6": [
    "14:1s9vway",
    "103:3w1aav",
    "38:53dfnt",
    "96:1ki71r3",
    "98:q6uvrn",
    "107:zayt5t",
    "50:1q6065q",
    "113:1f9tqtg"
  ],
  "0-7": [
    "14:hrgh5u",
    "104:9m1dli",
    "44:1hf1ixu",
    "50:naza3y",
    "143:inzvee",
    "86:17nwsba",
    "88:11vvkpf",
    "113:1eanlx4"
  ],
  "0-8": [
    "13:p7bapt",
    "121:1ybyoou",
    "45:1ek2drh",
    "283:kgcq2g",
    "131:rzx73f",
    "54:3o3bhq",
    "85:1dtx0lk",
    "67:17kz9jt"
  ],
  "1-0": [
    "20:1cub6z5",
    "74:1yq3s1k",
    "30:1i735kl",
    "111:1u04eft",
    "49:18091tc",
    "29:uaqpcu",
    "58:1p6zjsy",
    "107:1gs9y6d"
  ],
  "1-1": [
    "16:58d9pj",
    "89:14ub9aw",
    "41:1hv3a5x",
    "66:145ve0f",
    "86:12blm47",
    "37:15nx7uz",
    "57:1vo9tls",
    "85:1a3rlay"
  ],
  "1-2": [
    "9:r9syp3",
    "53:1u5fxn4",
    "29:vyruzf",
    "124:j7851g",
    "58:1vbqmkx",
    "47:4db4an",
    "71:3ko3xe",
    "73:188mi9"
  ],
  "1-3": [
    "29:3kbl50",
    "108:10g6alf",
    "41:1gu6pub",
    "136:6c5b3j",
    "104:s9q5pd",
    "99:1xjsj7a",
    "73:jsqb4u",
    "55:1n1zpck"
  ],
  "1-4": [
    "20:1t5dbwa",
    "88:jgm8ju",
    "25:1701vn3",
    "128:rjwqsk",
    "105:18djnz0",
    "58:j7xpw",
    "85:1es3u6h",
    "61:dgfs2t"
  ],
  "1-5": [
    "36:5l2foj",
    "172:1fov3qq",
    "59:hzu2i3",
    "154:1dgltno",
    "150:epxffc",
    "107:18j4be1",
    "89:1o6s6h0",
    "109:aouhed"
  ],
  "1-6": [
    "30:1vl6c5w",
    "90:1ia5vl9",
    "24:2mjcyn",
    "103:1v3qv79",
    "112:19506iv",
    "63:18jr6vm",
    "85:rthqj7",
    "67:a9tc2e"
  ],
  "2-0": [
    "23:1s8tetb",
    "87:1obgo92",
    "32:xuy63y",
    "126:10pl4u1",
    "53:453fk3",
    "31:qyrc5q",
    "76:175rvj4",
    "67:160kf8p"
  ],
  "2-1": [
    "11:1m6z87i",
    "52:okrwdx",
    "26:j3l0g1",
    "83:1wq8oki",
    "66:1xhvclb",
    "34:1oscfro",
    "37:kkgegc",
    "81:1502unx"
  ],
  "2-2": [
    "13:1slzlrz",
    "70:w42ixu",
    "29:67o32o",
    "63:1bv5w4o",
    "118:19n5e9o",
    "37:e1aj3m",
    "63:rcibsx",
    "79:xfef2o"
  ],
  "2-3": [
    "31:9lc9ph",
    "151:1klbyco",
    "38:nzhpxu",
    "133:1qawr60",
    "120:13zapuq",
    "111:7nqzjr",
    "71:1o2zbxf",
    "73:ivu62i"
  ],
  "2-4": [
    "20:12fjhlq",
    "118:14vbz85",
    "28:1p5g67e",
    "60:1x4mhwq",
    "95:8zfxpi",
    "60:19m1c8g",
    "85:t55an4",
    "58:1mpigxf"
  ],
  "2-5": [
    "23:slywsu",
    "108:ey7ylv",
    "34:1eamf2h",
    "99:yrnfvg",
    "123:1nqbhsh",
    "81:13wjkq6",
    "72:g3y861",
    "83:vq7xoh"
  ],
  "3-0": [
    "21:1m1k3q6",
    "82:1s9wiq2",
    "15:fgmxbr",
    "40:18xew1o",
    "79:xnwqm4",
    "32:pb5rl5",
    "59:4odw7r",
    "65:1kj7xg0"
  ],
  "3-1": [
    "12:b9cz9u",
    "74:191o8lc",
    "23:18wmobr",
    "76:h8zpvk",
    "61:1i36sfa",
    "38:smr4fp",
    "64:h4ebm7",
    "76:1c0ao15"
  ],
  "3-2": [
    "35:hm2osy",
    "97:izkhid",
    "37:sluz2h",
    "96:qjcdk0",
    "132:1yaoup3",
    "47:hymzph",
    "80:14h8756",
    "72:1h6tjsc"
  ],
  "3-3": [
    "32:o4coax",
    "149:10derhi",
    "27:iicb78",
    "79:1yarmp8",
    "104:gv7edd",
    "62:bgqd24",
    "103:y7cg4c",
    "109:1oscf36"
  ],
  "4-0": [
    "11:1yxm0r3",
    "69:1sasuz3",
    "31:1us990l",
    "98:1fmkuq7",
    "101:4e6ckd",
    "31:1anxjse",
    "53:dtbcc7",
    "100:prwm07"
  ],
  "4-1": [
    "16:18ps1qy",
    "74:91ah6h",
    "36:1fe4hmp",
    "80:1sxbfak",
    "101:9a4hi3",
    "40:k93cls",
    "37:p8jiqc",
    "81:1q4k9rr"
  ],
  "4-2": [
    "13:lvu1yn",
    "99:n0fcek",
    "25:1rmc1b",
    "104:1q2myq3",
    "95:1dg3816",
    "25:148mdwl",
    "66:6ikh7r",
    "88:172r9r8"
  ],
  "4-3": [
    "35:16kybpi",
    "106:ke0q59",
    "31:1dgohhv",
    "149:3d3yjq",
    "131:1ycc3iy",
    "35:ymd7a9",
    "69:1v7cw6w",
    "99:1opy72y"
  ],
  "4-4": [
    "34:1fatuov",
    "120:w8puvx",
    "60:1cadwsd",
    "129:1831wou",
    "135:zbbji7",
    "33:14jb0a4",
    "85:1ebxp65",
    "63:m6f91e"
  ],
  "4-5": [
    "34:16tjb64",
    "115:3x7oe3",
    "36:zhvrtz",
    "205:17p0hfd",
    "130:vu7etl",
    "127:175lnq5",
    "87:1gb3e4i",
    "98:vty58m"
  ]
};
const previousManifests = ["166:12hcww2","262:1wyp2wj","137:1ldq0c","165:17kx9v5","159:dnnr39","290:6gqjtw","343:1suftjd","150:rtbjmg","323:t9ivoy","429:2u3ehg","523:th1mnt"];

function contentStamp(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  }
  return value.length + ':' + (hash >>> 0).toString(36);
}

function updateSavedDefaults(state, topics) {
  if (state.contentLanguage === 'en') return;
  for (const topic of topics) {
    const saved = state.edits[topic.id];
    if (!Array.isArray(saved)) continue;
    state.edits[topic.id] = saved.map((value, index) => {
      if (typeof value === 'string' && contentStamp(value) === previousLessonFields[topic.id]?.[index]) {
        return topic.v[index];
      }
      return value;
    });
  }
  for (const [index, value] of Object.entries(state.yaml)) {
    if (typeof value === 'string' && contentStamp(value) === previousManifests[index]) {
      state.yaml[index] = manifests[index];
    }
  }
  state.contentLanguage = 'en';
}
