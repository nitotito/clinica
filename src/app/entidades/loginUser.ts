export interface loginUser{
    id:Number | null;
    dni:Number | null;
    contra:string;
    sessionToken?: string;
    tipoUsuario:string,
    habilitacion:string,
    nombre:String
}