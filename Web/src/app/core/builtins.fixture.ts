// GENERATED from Dal/Seed/builtins.json — do not edit by hand.
//
// The entries that ship with the app used to be declared in core/positions.ts and core/poses.ts,
// in the shapes below. They are rows of the database since the SeedBuiltins migration, and the
// app reads them through GET /api/library like anything else — a table compiled into the SPA
// could never be searched by the matching step, which is the whole reason they moved.
//
// What is left here is a fixture, and it exists for one reason: the geometry suites measure those
// exact joint values (is this fist anatomically possible, does this stance stay on the floor), and
// that question is about the DATA, not about where it is stored. Deleting it would have dropped a
// hundred assertions along with the constants.
//
// Regenerate whenever Dal/Seed/builtins.json changes — the two must say the same thing, or the
// suites are measuring a pose the app no longer has.
import { ChannelValues, RootOffset } from './stickboy';

export interface FixturePose {
  label: string;
  root: Partial<RootOffset>;
  joints: Record<string, ChannelValues>;
}

export interface FixtureMove {
  label: string;
  from: string;
  steps: { pose: string; duration: number }[];
}

export interface FixturePosition {
  id: string;
  name: string;
  builtin: boolean;
  joints: Record<string, ChannelValues>;
}

export const BUILTIN: Record<string, FixturePosition[]> = {
  "hand": [
    {
      "id": "builtin:hand:relaxed",
      "name": "Relaxed hand",
      "builtin": true,
      "joints": {
        "index_mcp": {
          "flex": 14,
          "spread": 0
        },
        "index_pip": {
          "flex": 22
        },
        "index_dip": {
          "flex": 10
        },
        "middle_mcp": {
          "flex": 14,
          "spread": 0
        },
        "middle_pip": {
          "flex": 22
        },
        "middle_dip": {
          "flex": 10
        },
        "ring_mcp": {
          "flex": 14,
          "spread": 0
        },
        "ring_pip": {
          "flex": 22
        },
        "ring_dip": {
          "flex": 10
        },
        "pinky_mcp": {
          "flex": 14,
          "spread": 0
        },
        "pinky_pip": {
          "flex": 22
        },
        "pinky_dip": {
          "flex": 10
        },
        "thumb_cmc": {
          "flex": 4
        },
        "thumb_mcp": {
          "flex": 10
        },
        "thumb_ip": {
          "flex": 10
        }
      }
    },
    {
      "id": "builtin:hand:fist",
      "name": "Fist",
      "builtin": true,
      "joints": {
        "index_mcp": {
          "flex": 88,
          "spread": 0
        },
        "index_pip": {
          "flex": 100
        },
        "index_dip": {
          "flex": 60
        },
        "middle_mcp": {
          "flex": 88,
          "spread": 0
        },
        "middle_pip": {
          "flex": 100
        },
        "middle_dip": {
          "flex": 60
        },
        "ring_mcp": {
          "flex": 88,
          "spread": 0
        },
        "ring_pip": {
          "flex": 100
        },
        "ring_dip": {
          "flex": 60
        },
        "pinky_mcp": {
          "flex": 88,
          "spread": 0
        },
        "pinky_pip": {
          "flex": 100
        },
        "pinky_dip": {
          "flex": 60
        },
        "thumb_cmc": {
          "spread": -20,
          "flex": 20
        },
        "thumb_mcp": {
          "flex": 35
        },
        "thumb_ip": {
          "flex": 80
        }
      }
    },
    {
      "id": "builtin:hand:open",
      "name": "Open hand, fingers spread",
      "builtin": true,
      "joints": {
        "index_mcp": {
          "flex": 0,
          "spread": 12
        },
        "index_pip": {
          "flex": 0
        },
        "index_dip": {
          "flex": 0
        },
        "middle_mcp": {
          "flex": 0,
          "spread": 0
        },
        "middle_pip": {
          "flex": 0
        },
        "middle_dip": {
          "flex": 0
        },
        "ring_mcp": {
          "flex": 0,
          "spread": 10
        },
        "ring_pip": {
          "flex": 0
        },
        "ring_dip": {
          "flex": 0
        },
        "pinky_mcp": {
          "flex": 0,
          "spread": 20
        },
        "pinky_pip": {
          "flex": 0
        },
        "pinky_dip": {
          "flex": 0
        },
        "thumb_cmc": {
          "spread": 45
        },
        "thumb_mcp": {
          "flex": 0
        },
        "thumb_ip": {
          "flex": 0
        }
      }
    },
    {
      "id": "builtin:hand:knife",
      "name": "Knife hand",
      "builtin": true,
      "joints": {
        "index_mcp": {
          "flex": 0,
          "spread": -3
        },
        "index_pip": {
          "flex": 0
        },
        "index_dip": {
          "flex": 0
        },
        "middle_mcp": {
          "flex": 0,
          "spread": 0
        },
        "middle_pip": {
          "flex": 0
        },
        "middle_dip": {
          "flex": 0
        },
        "ring_mcp": {
          "flex": 0,
          "spread": -3
        },
        "ring_pip": {
          "flex": 0
        },
        "ring_dip": {
          "flex": 0
        },
        "pinky_mcp": {
          "flex": 0,
          "spread": -3
        },
        "pinky_pip": {
          "flex": 0
        },
        "pinky_dip": {
          "flex": 0
        },
        "thumb_cmc": {
          "spread": -20
        },
        "thumb_mcp": {
          "flex": 20
        },
        "thumb_ip": {
          "flex": 10
        }
      }
    }
  ],
  "arm": [
    {
      "id": "builtin:arm:down",
      "name": "Arm down",
      "builtin": true,
      "joints": {}
    },
    {
      "id": "builtin:arm:guardFront",
      "name": "Front guard",
      "builtin": true,
      "joints": {
        "shoulder": {
          "flex": 50,
          "abd": -8
        },
        "elbow": {
          "flex": 115
        }
      }
    },
    {
      "id": "builtin:arm:guardRear",
      "name": "Rear guard",
      "builtin": true,
      "joints": {
        "shoulder": {
          "flex": 40,
          "abd": -14
        },
        "elbow": {
          "flex": 125
        }
      }
    },
    {
      "id": "builtin:arm:punch",
      "name": "Straight punch",
      "builtin": true,
      "joints": {
        "shoulder": {
          "flex": 98,
          "abd": -4
        },
        "elbow": {
          "flex": 4,
          "twist": -90
        }
      }
    },
    {
      "id": "builtin:arm:side",
      "name": "Arm out to the side",
      "builtin": true,
      "joints": {
        "shoulder": {
          "abd": 90
        },
        "elbow": {
          "twist": 90
        }
      }
    }
  ],
  "leg": [
    {
      "id": "builtin:leg:straight",
      "name": "Standing straight",
      "builtin": true,
      "joints": {}
    },
    {
      "id": "builtin:leg:front",
      "name": "Front leg (guard)",
      "builtin": true,
      "joints": {
        "hip": {
          "flex": 35,
          "abd": 8
        },
        "knee": {
          "flex": 45
        },
        "ankle": {
          "flex": -10
        }
      }
    },
    {
      "id": "builtin:leg:rear",
      "name": "Rear leg (guard)",
      "builtin": true,
      "joints": {
        "hip": {
          "flex": -30,
          "abd": 8
        },
        "knee": {
          "flex": 6
        },
        "ankle": {
          "flex": -20
        }
      }
    },
    {
      "id": "builtin:leg:frontKick",
      "name": "Front kick",
      "builtin": true,
      "joints": {
        "hip": {
          "flex": 88,
          "abd": 3
        },
        "knee": {
          "flex": 8
        },
        "ankle": {
          "flex": -25
        }
      }
    },
    {
      "id": "builtin:leg:chamber",
      "name": "Knee raised to the side",
      "builtin": true,
      "joints": {
        "hip": {
          "flex": 90,
          "abd": 55,
          "twist": -15
        },
        "knee": {
          "flex": 138
        },
        "ankle": {
          "flex": 30
        }
      }
    }
  ],
  "foot": [
    {
      "id": "builtin:foot:flat",
      "name": "Flat foot",
      "builtin": true,
      "joints": {}
    },
    {
      "id": "builtin:foot:curled",
      "name": "Toes curled (gripping)",
      "builtin": true,
      "joints": {
        "bigtoe_mtp": {
          "flex": 40,
          "spread": 0
        },
        "bigtoe_ip": {
          "flex": 50
        },
        "toe2_mtp": {
          "flex": 40,
          "spread": 0
        },
        "toe2_pip": {
          "flex": 50
        },
        "toe2_dip": {
          "flex": 30
        },
        "toe3_mtp": {
          "flex": 40,
          "spread": 0
        },
        "toe3_pip": {
          "flex": 50
        },
        "toe3_dip": {
          "flex": 30
        },
        "toe4_mtp": {
          "flex": 40,
          "spread": 0
        },
        "toe4_pip": {
          "flex": 50
        },
        "toe4_dip": {
          "flex": 30
        },
        "toe5_mtp": {
          "flex": 40,
          "spread": 0
        },
        "toe5_pip": {
          "flex": 50
        },
        "toe5_dip": {
          "flex": 30
        }
      }
    },
    {
      "id": "builtin:foot:raised",
      "name": "Toes raised",
      "builtin": true,
      "joints": {
        "bigtoe_mtp": {
          "flex": -50,
          "spread": 0
        },
        "bigtoe_ip": {
          "flex": 0
        },
        "toe2_mtp": {
          "flex": -50,
          "spread": 0
        },
        "toe2_pip": {
          "flex": 0
        },
        "toe2_dip": {
          "flex": 0
        },
        "toe3_mtp": {
          "flex": -50,
          "spread": 0
        },
        "toe3_pip": {
          "flex": 0
        },
        "toe3_dip": {
          "flex": 0
        },
        "toe4_mtp": {
          "flex": -50,
          "spread": 0
        },
        "toe4_pip": {
          "flex": 0
        },
        "toe4_dip": {
          "flex": 0
        },
        "toe5_mtp": {
          "flex": -50,
          "spread": 0
        },
        "toe5_pip": {
          "flex": 0
        },
        "toe5_dip": {
          "flex": 0
        }
      }
    },
    {
      "id": "builtin:foot:spread",
      "name": "Toes spread",
      "builtin": true,
      "joints": {
        "bigtoe_mtp": {
          "flex": -10,
          "spread": 15
        },
        "bigtoe_ip": {
          "flex": 0
        },
        "toe2_mtp": {
          "flex": -10,
          "spread": 8
        },
        "toe2_pip": {
          "flex": 0
        },
        "toe2_dip": {
          "flex": 0
        },
        "toe3_mtp": {
          "flex": -10,
          "spread": 6
        },
        "toe3_pip": {
          "flex": 0
        },
        "toe3_dip": {
          "flex": 0
        },
        "toe4_mtp": {
          "flex": -10,
          "spread": 10
        },
        "toe4_pip": {
          "flex": 0
        },
        "toe4_dip": {
          "flex": 0
        },
        "toe5_mtp": {
          "flex": -10,
          "spread": 18
        },
        "toe5_pip": {
          "flex": 0
        },
        "toe5_dip": {
          "flex": 0
        }
      }
    }
  ],
  "torso": [
    {
      "id": "builtin:torso:upright",
      "name": "Upright",
      "builtin": true,
      "joints": {}
    },
    {
      "id": "builtin:torso:forward",
      "name": "Leaning forward",
      "builtin": true,
      "joints": {
        "spine": {
          "flex": 10
        },
        "chest": {
          "flex": 12
        },
        "neck": {
          "flex": -8
        },
        "head": {
          "flex": -8
        }
      }
    },
    {
      "id": "builtin:torso:back",
      "name": "Leaning back",
      "builtin": true,
      "joints": {
        "spine": {
          "flex": -8
        },
        "chest": {
          "flex": -8
        },
        "neck": {
          "flex": 8
        },
        "head": {
          "flex": 8
        }
      }
    },
    {
      "id": "builtin:torso:twistLeft",
      "name": "Turned to the left",
      "builtin": true,
      "joints": {
        "spine": {
          "twist": 20
        },
        "chest": {
          "twist": 25
        },
        "neck": {
          "twist": -15
        },
        "head": {
          "twist": -15
        }
      }
    }
  ]
};

export const POSES: Record<string, FixturePose> = {
  "attention": {
    "label": "Attention",
    "root": {
      "x": 0,
      "z": 0,
      "lift": 0
    },
    "joints": {
      "shoulder_L": {
        "abd": 4
      },
      "shoulder_R": {
        "abd": 4
      },
      "index_mcp_L": {
        "flex": 14,
        "spread": 0
      },
      "index_pip_L": {
        "flex": 22
      },
      "index_dip_L": {
        "flex": 10
      },
      "middle_mcp_L": {
        "flex": 14,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 22
      },
      "middle_dip_L": {
        "flex": 10
      },
      "ring_mcp_L": {
        "flex": 14,
        "spread": 0
      },
      "ring_pip_L": {
        "flex": 22
      },
      "ring_dip_L": {
        "flex": 10
      },
      "pinky_mcp_L": {
        "flex": 14,
        "spread": 0
      },
      "pinky_pip_L": {
        "flex": 22
      },
      "pinky_dip_L": {
        "flex": 10
      },
      "thumb_cmc_L": {
        "flex": 4
      },
      "thumb_mcp_L": {
        "flex": 10
      },
      "thumb_ip_L": {
        "flex": 10
      },
      "index_mcp_R": {
        "flex": 14,
        "spread": 0
      },
      "index_pip_R": {
        "flex": 22
      },
      "index_dip_R": {
        "flex": 10
      },
      "middle_mcp_R": {
        "flex": 14,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 22
      },
      "middle_dip_R": {
        "flex": 10
      },
      "ring_mcp_R": {
        "flex": 14,
        "spread": 0
      },
      "ring_pip_R": {
        "flex": 22
      },
      "ring_dip_R": {
        "flex": 10
      },
      "pinky_mcp_R": {
        "flex": 14,
        "spread": 0
      },
      "pinky_pip_R": {
        "flex": 22
      },
      "pinky_dip_R": {
        "flex": 10
      },
      "thumb_cmc_R": {
        "flex": 4
      },
      "thumb_mcp_R": {
        "flex": 10
      },
      "thumb_ip_R": {
        "flex": 10
      }
    }
  },
  "guard": {
    "label": "Ready stance",
    "root": {
      "x": 0,
      "z": 0,
      "lift": 0
    },
    "joints": {
      "spine": {
        "flex": 5,
        "twist": -8
      },
      "chest": {
        "flex": 6,
        "twist": -10
      },
      "neck": {
        "flex": -6,
        "twist": 9
      },
      "head": {
        "flex": -6,
        "twist": 9
      },
      "hip_L": {
        "flex": 35,
        "abd": 8
      },
      "knee_L": {
        "flex": 45
      },
      "ankle_L": {
        "flex": -10
      },
      "hip_R": {
        "flex": -30,
        "abd": 8
      },
      "knee_R": {
        "flex": 6
      },
      "ankle_R": {
        "flex": -20
      },
      "shoulder_L": {
        "flex": 50,
        "abd": -8
      },
      "elbow_L": {
        "flex": 115
      },
      "shoulder_R": {
        "flex": 40,
        "abd": -14
      },
      "elbow_R": {
        "flex": 125
      },
      "index_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_L": {
        "flex": 100
      },
      "index_dip_L": {
        "flex": 60
      },
      "middle_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 100
      },
      "middle_dip_L": {
        "flex": 60
      },
      "ring_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_L": {
        "flex": 100
      },
      "ring_dip_L": {
        "flex": 60
      },
      "pinky_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_L": {
        "flex": 100
      },
      "pinky_dip_L": {
        "flex": 60
      },
      "thumb_cmc_L": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_L": {
        "flex": 35
      },
      "thumb_ip_L": {
        "flex": 80
      },
      "index_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_R": {
        "flex": 100
      },
      "index_dip_R": {
        "flex": 60
      },
      "middle_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 100
      },
      "middle_dip_R": {
        "flex": 60
      },
      "ring_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_R": {
        "flex": 100
      },
      "ring_dip_R": {
        "flex": 60
      },
      "pinky_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_R": {
        "flex": 100
      },
      "pinky_dip_R": {
        "flex": 60
      },
      "thumb_cmc_R": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_R": {
        "flex": 35
      },
      "thumb_ip_R": {
        "flex": 80
      }
    }
  },
  "punch": {
    "label": "Straight punch",
    "root": {
      "x": 0,
      "z": 0,
      "lift": 0
    },
    "joints": {
      "spine": {
        "flex": 5,
        "twist": 8
      },
      "chest": {
        "flex": 6,
        "twist": 10
      },
      "neck": {
        "flex": -6,
        "twist": -9
      },
      "head": {
        "flex": -6,
        "twist": -9
      },
      "hip_L": {
        "flex": 35,
        "abd": 8
      },
      "knee_L": {
        "flex": 45
      },
      "ankle_L": {
        "flex": -10
      },
      "hip_R": {
        "flex": -30,
        "abd": 8
      },
      "knee_R": {
        "flex": 6
      },
      "ankle_R": {
        "flex": -20
      },
      "shoulder_R": {
        "flex": 98,
        "abd": -4
      },
      "elbow_R": {
        "flex": 4,
        "twist": -90
      },
      "shoulder_L": {
        "flex": 50,
        "abd": -8,
        "twist": -30
      },
      "elbow_L": {
        "flex": 125
      },
      "index_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_L": {
        "flex": 100
      },
      "index_dip_L": {
        "flex": 60
      },
      "middle_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 100
      },
      "middle_dip_L": {
        "flex": 60
      },
      "ring_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_L": {
        "flex": 100
      },
      "ring_dip_L": {
        "flex": 60
      },
      "pinky_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_L": {
        "flex": 100
      },
      "pinky_dip_L": {
        "flex": 60
      },
      "thumb_cmc_L": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_L": {
        "flex": 35
      },
      "thumb_ip_L": {
        "flex": 80
      },
      "index_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_R": {
        "flex": 100
      },
      "index_dip_R": {
        "flex": 60
      },
      "middle_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 100
      },
      "middle_dip_R": {
        "flex": 60
      },
      "ring_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_R": {
        "flex": 100
      },
      "ring_dip_R": {
        "flex": 60
      },
      "pinky_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_R": {
        "flex": 100
      },
      "pinky_dip_R": {
        "flex": 60
      },
      "thumb_cmc_R": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_R": {
        "flex": 35
      },
      "thumb_ip_R": {
        "flex": 80
      }
    }
  },
  "kick": {
    "label": "Front kick",
    "root": {
      "x": 0,
      "z": 0,
      "lift": 0
    },
    "joints": {
      "spine": {
        "flex": -10
      },
      "chest": {
        "flex": -6
      },
      "neck": {
        "flex": 8
      },
      "head": {
        "flex": 8
      },
      "hip_R": {
        "flex": 88,
        "abd": 3
      },
      "knee_R": {
        "flex": 8
      },
      "ankle_R": {
        "flex": -25
      },
      "hip_L": {
        "flex": 0,
        "abd": -6
      },
      "knee_L": {
        "flex": 12
      },
      "ankle_L": {
        "flex": -12
      },
      "shoulder_L": {
        "flex": 50,
        "abd": -8
      },
      "elbow_L": {
        "flex": 115
      },
      "shoulder_R": {
        "flex": 55,
        "abd": -10
      },
      "elbow_R": {
        "flex": 110
      },
      "index_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_L": {
        "flex": 100
      },
      "index_dip_L": {
        "flex": 60
      },
      "middle_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 100
      },
      "middle_dip_L": {
        "flex": 60
      },
      "ring_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_L": {
        "flex": 100
      },
      "ring_dip_L": {
        "flex": 60
      },
      "pinky_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_L": {
        "flex": 100
      },
      "pinky_dip_L": {
        "flex": 60
      },
      "thumb_cmc_L": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_L": {
        "flex": 35
      },
      "thumb_ip_L": {
        "flex": 80
      },
      "index_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_R": {
        "flex": 100
      },
      "index_dip_R": {
        "flex": 60
      },
      "middle_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 100
      },
      "middle_dip_R": {
        "flex": 60
      },
      "ring_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_R": {
        "flex": 100
      },
      "ring_dip_R": {
        "flex": 60
      },
      "pinky_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_R": {
        "flex": 100
      },
      "pinky_dip_R": {
        "flex": 60
      },
      "thumb_cmc_R": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_R": {
        "flex": 35
      },
      "thumb_ip_R": {
        "flex": 80
      }
    }
  },
  "knife": {
    "label": "Knife-hand block",
    "root": {
      "x": 0,
      "z": 0,
      "lift": 0
    },
    "joints": {
      "spine": {
        "flex": 4,
        "twist": -10
      },
      "chest": {
        "flex": 4,
        "twist": -12
      },
      "neck": {
        "flex": -4,
        "twist": 11
      },
      "head": {
        "flex": -4,
        "twist": 11
      },
      "hip_L": {
        "flex": 35,
        "abd": 8
      },
      "knee_L": {
        "flex": 45
      },
      "ankle_L": {
        "flex": -10
      },
      "hip_R": {
        "flex": -30,
        "abd": 8
      },
      "knee_R": {
        "flex": 6
      },
      "ankle_R": {
        "flex": -20
      },
      "shoulder_L": {
        "flex": 62,
        "abd": 22
      },
      "elbow_L": {
        "flex": 95,
        "twist": -35
      },
      "wrist_L": {
        "dev": 10
      },
      "shoulder_R": {
        "flex": 30,
        "abd": -22
      },
      "elbow_R": {
        "flex": 105,
        "twist": -70
      },
      "index_mcp_L": {
        "flex": 0,
        "spread": -3
      },
      "index_pip_L": {
        "flex": 0
      },
      "index_dip_L": {
        "flex": 0
      },
      "middle_mcp_L": {
        "flex": 0,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 0
      },
      "middle_dip_L": {
        "flex": 0
      },
      "ring_mcp_L": {
        "flex": 0,
        "spread": -3
      },
      "ring_pip_L": {
        "flex": 0
      },
      "ring_dip_L": {
        "flex": 0
      },
      "pinky_mcp_L": {
        "flex": 0,
        "spread": -3
      },
      "pinky_pip_L": {
        "flex": 0
      },
      "pinky_dip_L": {
        "flex": 0
      },
      "thumb_cmc_L": {
        "spread": -20,
        "flex": 0
      },
      "thumb_mcp_L": {
        "flex": 20
      },
      "thumb_ip_L": {
        "flex": 10
      },
      "index_mcp_R": {
        "flex": 0,
        "spread": -3
      },
      "index_pip_R": {
        "flex": 0
      },
      "index_dip_R": {
        "flex": 0
      },
      "middle_mcp_R": {
        "flex": 0,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 0
      },
      "middle_dip_R": {
        "flex": 0
      },
      "ring_mcp_R": {
        "flex": 0,
        "spread": -3
      },
      "ring_pip_R": {
        "flex": 0
      },
      "ring_dip_R": {
        "flex": 0
      },
      "pinky_mcp_R": {
        "flex": 0,
        "spread": -3
      },
      "pinky_pip_R": {
        "flex": 0
      },
      "pinky_dip_R": {
        "flex": 0
      },
      "thumb_cmc_R": {
        "spread": -20,
        "flex": 0
      },
      "thumb_mcp_R": {
        "flex": 20
      },
      "thumb_ip_R": {
        "flex": 10
      }
    }
  },
  "open": {
    "label": "Open hands (T-pose)",
    "root": {
      "x": 0,
      "z": 0,
      "lift": 0
    },
    "joints": {
      "shoulder_L": {
        "abd": 90
      },
      "shoulder_R": {
        "abd": 90
      },
      "elbow_L": {
        "twist": 90
      },
      "elbow_R": {
        "twist": 90
      },
      "index_mcp_L": {
        "flex": 0,
        "spread": 12
      },
      "index_pip_L": {
        "flex": 0
      },
      "index_dip_L": {
        "flex": 0
      },
      "middle_mcp_L": {
        "flex": 0,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 0
      },
      "middle_dip_L": {
        "flex": 0
      },
      "ring_mcp_L": {
        "flex": 0,
        "spread": 10
      },
      "ring_pip_L": {
        "flex": 0
      },
      "ring_dip_L": {
        "flex": 0
      },
      "pinky_mcp_L": {
        "flex": 0,
        "spread": 20
      },
      "pinky_pip_L": {
        "flex": 0
      },
      "pinky_dip_L": {
        "flex": 0
      },
      "thumb_cmc_L": {
        "spread": 45
      },
      "thumb_mcp_L": {
        "flex": 0
      },
      "thumb_ip_L": {
        "flex": 0
      },
      "index_mcp_R": {
        "flex": 0,
        "spread": 12
      },
      "index_pip_R": {
        "flex": 0
      },
      "index_dip_R": {
        "flex": 0
      },
      "middle_mcp_R": {
        "flex": 0,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 0
      },
      "middle_dip_R": {
        "flex": 0
      },
      "ring_mcp_R": {
        "flex": 0,
        "spread": 10
      },
      "ring_pip_R": {
        "flex": 0
      },
      "ring_dip_R": {
        "flex": 0
      },
      "pinky_mcp_R": {
        "flex": 0,
        "spread": 20
      },
      "pinky_pip_R": {
        "flex": 0
      },
      "pinky_dip_R": {
        "flex": 0
      },
      "thumb_cmc_R": {
        "spread": 45
      },
      "thumb_mcp_R": {
        "flex": 0
      },
      "thumb_ip_R": {
        "flex": 0
      }
    }
  },
  "chamber": {
    "label": "Roundhouse chamber",
    "root": {
      "x": -0.039,
      "z": 0.055,
      "lift": 0
    },
    "joints": {
      "pelvis": {
        "twist": 15
      },
      "spine": {
        "flex": -4,
        "bend": 6,
        "twist": -8
      },
      "chest": {
        "flex": -4,
        "bend": 8,
        "twist": -6
      },
      "neck": {
        "twist": -4
      },
      "head": {
        "twist": -4
      },
      "hip_L": {
        "flex": 35,
        "abd": 8
      },
      "knee_L": {
        "flex": 45
      },
      "ankle_L": {
        "flex": -10
      },
      "shoulder_L": {
        "flex": 50,
        "abd": -8
      },
      "elbow_L": {
        "flex": 115
      },
      "shoulder_R": {
        "flex": 30,
        "abd": -12
      },
      "elbow_R": {
        "flex": 120
      },
      "hip_R": {
        "flex": 90,
        "abd": 55,
        "twist": -15
      },
      "knee_R": {
        "flex": 138
      },
      "ankle_R": {
        "flex": 30
      },
      "index_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_L": {
        "flex": 100
      },
      "index_dip_L": {
        "flex": 60
      },
      "middle_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 100
      },
      "middle_dip_L": {
        "flex": 60
      },
      "ring_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_L": {
        "flex": 100
      },
      "ring_dip_L": {
        "flex": 60
      },
      "pinky_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_L": {
        "flex": 100
      },
      "pinky_dip_L": {
        "flex": 60
      },
      "thumb_cmc_L": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_L": {
        "flex": 35
      },
      "thumb_ip_L": {
        "flex": 80
      },
      "index_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_R": {
        "flex": 100
      },
      "index_dip_R": {
        "flex": 60
      },
      "middle_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 100
      },
      "middle_dip_R": {
        "flex": 60
      },
      "ring_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_R": {
        "flex": 100
      },
      "ring_dip_R": {
        "flex": 60
      },
      "pinky_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_R": {
        "flex": 100
      },
      "pinky_dip_R": {
        "flex": 60
      },
      "thumb_cmc_R": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_R": {
        "flex": 35
      },
      "thumb_ip_R": {
        "flex": 80
      }
    }
  },
  "roundhouse": {
    "label": "Roundhouse kick",
    "root": {
      "x": -0.068,
      "z": 0.162,
      "lift": 0
    },
    "joints": {
      "pelvis": {
        "twist": 40
      },
      "spine": {
        "flex": -8,
        "bend": 16,
        "twist": -10
      },
      "chest": {
        "flex": -8,
        "bend": 18,
        "twist": -10
      },
      "neck": {
        "twist": -10
      },
      "head": {
        "twist": -10
      },
      "hip_L": {
        "flex": 35,
        "abd": 8
      },
      "knee_L": {
        "flex": 45
      },
      "ankle_L": {
        "flex": -10
      },
      "shoulder_L": {
        "flex": 50,
        "abd": -8
      },
      "elbow_L": {
        "flex": 115
      },
      "shoulder_R": {
        "flex": 20,
        "abd": 30
      },
      "elbow_R": {
        "flex": 90
      },
      "hip_R": {
        "flex": 100,
        "abd": 25,
        "twist": -35
      },
      "knee_R": {
        "flex": 8
      },
      "ankle_R": {
        "flex": 35
      },
      "index_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_L": {
        "flex": 100
      },
      "index_dip_L": {
        "flex": 60
      },
      "middle_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_L": {
        "flex": 100
      },
      "middle_dip_L": {
        "flex": 60
      },
      "ring_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_L": {
        "flex": 100
      },
      "ring_dip_L": {
        "flex": 60
      },
      "pinky_mcp_L": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_L": {
        "flex": 100
      },
      "pinky_dip_L": {
        "flex": 60
      },
      "thumb_cmc_L": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_L": {
        "flex": 35
      },
      "thumb_ip_L": {
        "flex": 80
      },
      "index_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "index_pip_R": {
        "flex": 100
      },
      "index_dip_R": {
        "flex": 60
      },
      "middle_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "middle_pip_R": {
        "flex": 100
      },
      "middle_dip_R": {
        "flex": 60
      },
      "ring_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "ring_pip_R": {
        "flex": 100
      },
      "ring_dip_R": {
        "flex": 60
      },
      "pinky_mcp_R": {
        "flex": 88,
        "spread": 0
      },
      "pinky_pip_R": {
        "flex": 100
      },
      "pinky_dip_R": {
        "flex": 60
      },
      "thumb_cmc_R": {
        "spread": -20,
        "flex": 20
      },
      "thumb_mcp_R": {
        "flex": 35
      },
      "thumb_ip_R": {
        "flex": 80
      }
    }
  }
};

export const POSE_ORDER = ["attention", "guard", "punch", "kick", "knife", "open", "chamber", "roundhouse"];

export const MOVES: Record<string, FixtureMove> = {
  "roundhouse": {
    "label": "Roundhouse kick",
    "from": "guard",
    "steps": [
      {
        "pose": "chamber",
        "duration": 0.45
      },
      {
        "pose": "roundhouse",
        "duration": 0.22
      },
      {
        "pose": "chamber",
        "duration": 0.3
      },
      {
        "pose": "guard",
        "duration": 0.45
      }
    ]
  }
};

export const MOVE_ORDER = ["roundhouse"];
