'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const dataPermisos = req.body

        dataPermisos.forEach((permiso) => {
            mysqlConnection.query('INSERT INTO fc_detalle_asig_permisos_usuarios (fcpu_estado, fcus_id, fcpe_id, fcpu_fecha_crea, fcpu_fecha_mod, fcpu_usuario_mod, fcpu_usuario_crea) VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);', [permiso.estado, permiso.iduser, permiso.id, permiso.usuario, permiso.usuario], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar permiso!",
                        error: err
                    })  
                }      
            });
        });	
        return res.status(200).send({
            status: "Success",
            message: "Se registraron los permisos correctamente!"
        }); 	
	},
    rptper: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

        const {filtro_1, filtro_2, fcus_id, fcpe_id} = params;

        let query = ``;

        if(filtro_1 == 'All'){
            /** Todos los usuarios */
            if(filtro_2 == 'Allp'){
                /** Todos los permisos */
                query = `Select p.fcpe_id id, p.fcpe_nombre nombre, d.fcpu_estado estado, u.fcus_nombre usuario From fc_detalle_asig_permisos_usuarios d Inner Join fc_permisos p On d.fcpe_id=p.fcpe_id Inner Join fc_usuarios u On d.fcus_id=u.fcus_id Order By u.fcus_nombre, p.fcpe_nombre;`;
            }else{
                /** Permiso específico */
                query = `Select p.fcpe_id id, p.fcpe_nombre nombre, d.fcpu_estado estado, u.fcus_nombre usuario From fc_detalle_asig_permisos_usuarios d Inner Join fc_permisos p On d.fcpe_id=p.fcpe_id Inner Join fc_usuarios u On d.fcus_id=u.fcus_id Where d.fcpe_id=`+fcpe_id+` Order By u.fcus_nombre, p.fcpe_nombre;`;
            }
        }else{
            /** Usuario específico */
            if(filtro_2 == 'Allp'){
                /** Todos los permisos */
                query = `Select p.fcpe_id id, p.fcpe_nombre nombre, d.fcpu_estado estado, u.fcus_nombre usuario From fc_detalle_asig_permisos_usuarios d Inner Join fc_permisos p On d.fcpe_id=p.fcpe_id Inner Join fc_usuarios u On d.fcus_id=u.fcus_id Where d.fcus_id=`+fcus_id+` Order By u.fcus_nombre, p.fcpe_nombre;`;
            }else{
                /** Permiso específico */
                query = `Select p.fcpe_id id, p.fcpe_nombre nombre, d.fcpu_estado estado, u.fcus_nombre usuario From fc_detalle_asig_permisos_usuarios d Inner Join fc_permisos p On d.fcpe_id=p.fcpe_id Inner Join fc_usuarios u On d.fcus_id=u.fcus_id Where d.fcus_id=`+fcus_id+` and d.fcpe_id=`+fcpe_id+` Order By u.fcus_nombre, p.fcpe_nombre;`;
            }
        }

        mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al generar reporte de permisos!",
                    error: err
                })  
            }  
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    permiso: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                }); 
            }	    
        });	
	},
    updateh: (req, res) =>{
        let idpr = req.params.id;
        let idus = req.params.idu;
        //--Actualizar información del permiso--//
        mysqlConnection.query("Update fc_detalle_asig_permisos_usuarios Set fcpu_estado='Habilitado', fcpu_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcpu_usuario_mod=? Where fcpu_id=?;", [idus, idpr], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al habilitar permiso!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Se habilitó el permiso correctamente!",
            });        
        });
    },
    updatedh: (req, res) =>{
        let idpr = req.params.id;
        let idus = req.params.idu;
        //--Actualizar información del permiso--//
        mysqlConnection.query("Update fc_detalle_asig_permisos_usuarios Set fcpu_estado='Deshabilitado', fcpu_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcpu_usuario_mod=? Where fcpu_id=?;", [idus, idpr], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al deshabilitar permiso!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Se deshabilitó el permiso correctamente!",
            });        
        });
    },
    deletep: (req, res) =>{
        let idpr = req.params.id;
        //--Eliminar información del permiso--//
        mysqlConnection.query("Delete From fc_detalle_asig_permisos_usuarios Where fcpu_id=?;", [idpr], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al eliminar permiso!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Se eliminó el permiso correctamente!",
            });        
        });
    },
    update: (req, res) => {
		//--Recoger datos del permiso
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_estado = !validator.isEmpty(params.fcpu_estado);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_estado){
            //--Comprobar si nuevo permiso existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_detalle_asig_permisos_usuarios WHERE fcpu_id = "+params.fcpu_id+";", (err, permiso)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar permiso específico!"
                    })  
                }
                if (permiso.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de permiso
                    const {fcpu_estado, fcus_id, fcpe_id, fcpu_id} = params;
                    const query = `
                        UPDATE fc_detalle_asig_permisos_usuarios SET fcpu_estado=?, fcus_id=?, fcpe_id=?, fcpu_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcpu_id=?;
                    `;
                    //--Actualizar información del permiso--//
                    mysqlConnection.query(query, [fcpu_estado, fcus_id, fcpe_id, fcpu_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar permiso!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el permiso correctamente!",
                            permiso: rows
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "El permiso "+params.fcpu_id+" no está registrado!"
                    });  
                }
            });
        }else{
            return res.status(500).send({
                //--Validación de datos enviados incorrecta--//
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}); 
		}
    },
    showm: (req, res) => { 
        let idpr = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_detalle_asig_permisos_usuarios Where fcpu_id="+idpr, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar permiso!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                permiso: rows
            });        
        })
    },
    showg: (req, res) => {
		mysqlConnection.query("Select u.fcus_nombre usuario, p.fcpe_nombre permiso, a.fcpu_estado estado From fc_detalle_asig_permisos_usuarios a Inner Join fc_permisos p On a.fcpe_id=p.fcpe_id Inner Join fc_usuarios u On a.fcus_id=u.fcus_id Order by p.fcpe_nombre", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar permisos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                permiso: rows
            });        
        })
    },
    showsl: (req, res) => {
        let idusr = req.params.id;
		mysqlConnection.query("SELECT fcpe_id id, fcpe_nombre nombre FROM fc_permisos Where fcpe_estado='Habilitado' and fcpe_id Not In (Select fcpe_id From fc_detalle_asig_permisos_usuarios Where fcus_id="+idusr+") ORDER BY fcpe_numero;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar permisos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                permiso: rows
            });        
        })
    },
    showpu: (req, res) => {
        let idus = req.params.id;
		mysqlConnection.query("Select u.fcus_nombre usuario, p.fcpe_nombre permiso, a.fcpu_estado estado, a.fcpu_id idprm From fc_detalle_asig_permisos_usuarios a Inner Join fc_permisos p On a.fcpe_id=p.fcpe_id Inner Join fc_usuarios u On a.fcus_id=u.fcus_id Where a.fcus_id="+idus+" Order by p.fcpe_nombre", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar permisos del usuario!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                permisos: rows
            });        
        })
    },
    showptp: (req, res) => {
        let idperf = req.params.id;
		mysqlConnection.query("Select fcpe_id id From fc_permisos_tipo_usuario Where fcpf_id="+idperf+" Order by fctp_id;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar permisos del tipo de usuario!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    permisos: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    },
    showpm: (req, res) => {
		mysqlConnection.query("SELECT fcpe_id id, fcpe_nombre nombre FROM fc_permisos Where fcpe_estado='Habilitado' ORDER BY fcpe_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar permisos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                permiso: rows
            });        
        })
    }
}

module.exports = controller;