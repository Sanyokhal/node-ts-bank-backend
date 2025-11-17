import {Request} from "express";
import * as jwt from "jsonwebtoken";
import {UserInterface} from "../interfaces/UserInterface";

export interface AuthRequest extends Request {
    user?: UserInterface | jwt.JwtPayload
}