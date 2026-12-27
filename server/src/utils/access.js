import Project from "../models/Project.js";
import Target from "../models/Target.js";

export function isProjectMember(project, user) {
  if (!project || !user) return false;
  if (user.role === "admin") return true;
  const uid = user._id.toString();
  if (project.ownerId.toString() === uid) return true;
  return (project.members || []).some((m) => m.userId.toString() === uid);
}

export async function getAuthorizedProject(projectId, user) {
  const project = await Project.findById(projectId);
  if (!project) return { error: "Project not found.", status: 404 };
  if (!isProjectMember(project, user)) {
    return { error: "Access denied to this project.", status: 403 };
  }
  return { project };
}

export async function getAuthorizedTarget(targetId, user) {
  const target = await Target.findById(targetId);
  if (!target) return { error: "Target not found.", status: 404 };
  const { project, error, status } = await getAuthorizedProject(target.projectId, user);
  if (error) return { error, status };
  return { target, project };
}

export async function getAccessibleProjectIds(user) {
  if (user.role === "admin") {
    const all = await Project.find().select("_id");
    return all.map((p) => p._id);
  }
  const projects = await Project.find({
    $or: [{ ownerId: user._id }, { "members.userId": user._id }],
  }).select("_id");
  return projects.map((p) => p._id);
}
