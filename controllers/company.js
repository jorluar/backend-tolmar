'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Actualización de la información de la compañia--//
    update: (req, res) => {
		//--Recoger datos del compañia
		const params = req.body;

        mysqlConnection.query("SELECT * FROM fc_company WHERE fcco_id = "+params.fcco_id+";", (err, rowsc)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar compañia!"
                })  
            }
            if (rowsc.length > 0) {
                //-- Si existe --//
                //-- Crear objeto de compañia
                const {fcco_propietario, fcco_rtn, fcco_telefono_contacto1, fcco_telefono_contacto2, fcco_correo, fcco_web, fcco_facebook, fcco_instagram, fcco_tiktok, fcus_id, fcco_base_canje, fcco_num_puntos, fcco_id} = params;
                const query = `
                    UPDATE fc_company SET fcco_propietario=?, fcco_rtn=?, fcco_telefono_contacto1=?, fcco_telefono_contacto2=?, fcco_correo=?, fcco_web=?, fcco_facebook=?, fcco_instagram=?, fcco_tiktok=?, fcco_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcco_usuario_mod=?, fcco_base_canje=?, fcco_num_puntos=? WHERE fcco_id=?;
                `;
                //--Actualizar información del compañia--//
                mysqlConnection.query(query, [fcco_propietario, fcco_rtn, fcco_telefono_contacto1, fcco_telefono_contacto2, fcco_correo, fcco_web, fcco_facebook, fcco_instagram, fcco_tiktok, fcus_id, fcco_base_canje, fcco_num_puntos, fcco_id], (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar compañia!",
                            error: err
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        message: "Se actualizó el compañia correctamente!"
                    });        
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "No hay compañias registradas en el sistema!"
                });  
            }
        });
    },
    //--Información de la compañia--//
    show: (req, res) => { 
		mysqlConnection.query("SELECT * FROM fc_company;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compañia!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                company: rows
            });        
        })
    }
}

module.exports = controller;