const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/auth.middleware");
const { validate } = require("../validators/auth.validator");
const { createGroupSchema, joinGroupSchema } = require("../validators/app.validator");
const {
    listGroups,
    createGroup,
    joinGroup,
    getGroupDetail,
    deleteGroup,
    removeMember
} = require("../controllers/group.controller");

router.use(verifyToken);

router.get("/", listGroups);
router.post("/", validate(createGroupSchema), createGroup);
router.post("/join", validate(joinGroupSchema), joinGroup);
router.get("/:id", getGroupDetail);
router.delete("/:id", deleteGroup);
router.delete("/:id/members/:memberId", removeMember);

module.exports = router;
