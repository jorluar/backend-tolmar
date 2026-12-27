'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    saveab: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        const dataFacturas = params.facturas;
        const {abono, observacion, fctp_id, fccl_id, fcus_id, totaliq, nwsaldopositivo, tipoab} = params;
        const query = `Insert Into fc_abonos (fcab_fecha, fcab_monto, fcab_observacion, fcab_tipo, fcab_tot_fac_liquid, fcab_saldo_pos_sobra, fcab_fecha_mod, fctp_id, fccl_id, fcus_id) Values (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?) `;

        mysqlConnection.query(query, [abono, observacion, tipoab, totaliq, nwsaldopositivo, fctp_id, fccl_id, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar abono a cliente!",
                    error: err
                })  
            }
            //---Verificar si hay facturas que liquidar--//
            if(dataFacturas.length > 0){
                mysqlConnection.query("Update fc_ventas Set fcvta_estado=5, fcvta_fecha_pago_credito=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcvta_id IN ("+dataFacturas+");", (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar estado de facturas al crédito como pagadas!",
                            error: err
                        })  
                    }
                    //--Restar total de facturas liquidadas al saldo actual del cliente
                    mysqlConnection.query("Update fc_clientes Set fccl_credito_actual=(fccl_credito_actual - "+totaliq+"), fccl_saldo_positivo="+nwsaldopositivo+", fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccl_id="+fccl_id+";", (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar saldo final del cliente!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok"
                        });  
                    });   
                });
            }else{
                mysqlConnection.query("Update fc_ventas Set fcvta_fecha_pago_credito=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcvta_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccl_id="+fccl_id+" and fcvta_tipo='Crédito' and fcvta_estado=2;", (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar fecha de pago de factura al crédito!",
                            error: err
                        })  
                    }
                    //--Actualizar saldo a favor del cliente
                    let queryc="Update fc_clientes Set fccl_saldo_positivo="+nwsaldopositivo+", fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccl_id="+fccl_id+";";

                    mysqlConnection.query(queryc, (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar saldo positivo del cliente!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok"
                        });  
                    });
                }); 
            }
        });
    },
    savesc: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        const {abono, observacion, fctp_id, idcliente, fcus_id, nwsaldo} = params;
        const query = `Insert Into fc_abonos (fcab_fecha, fcab_monto, fcab_observacion, fcab_tipo, fcab_fecha_mod, fctp_id, fccl_id, fcus_id) Values (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, 'Abono Positivo', DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?) `;

        mysqlConnection.query(query, [abono, observacion, fctp_id, idcliente, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar abono a favor del cliente!",
                    error: err
                })  
            }
            //--Actualizar saldo a favor del cliente
            mysqlConnection.query("Update fc_clientes Set fccl_saldo_positivo="+nwsaldo+", fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccl_id="+idcliente+";", (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al actualizar saldo positivo del cliente!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    type: "Ok"
                });  
            });
        });
    },
    //--Registrar un nuevo cliente--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;

		//-- Validar los datos
		try{
            var validate_nombre = !validator.isEmpty(params.fccl_primer_nombre);
            var validate_apellido = !validator.isEmpty(params.fccl_primer_apellido);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre && validate_apellido){
            //-- Crear objeto de cliente
            const {fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_direccion_envio, fccl_mayorista, fcus_id} = params;
            
            //--Verificar si viene identidad via post
            if(fccl_identidad.length > 0){
                //--Verificar si existe registrada la identidad que llega via post
                mysqlConnection.query("SELECT fccl_estado sts FROM fc_clientes WHERE fccl_identidad = '"+fccl_identidad+"';", (err, rowid)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al buscar cliente específico!"
                        })  
                    }
                    if (rowid.length > 0) {
                        return res.status(200).send({
                            status: "Success",
                            type: "ExId"
                        }); 
                    }else{
                        //--Verificar si llega RTN Via Post
                        if(fccl_rtn.length > 0){
                            //--Verificar si existe registrada la RTN que llega via post
                            mysqlConnection.query("SELECT fccl_estado sts FROM fc_clientes WHERE fccl_rtn = '"+fccl_rtn+"';", (err, rowrtn)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al buscar cliente específico!"
                                    })  
                                }
                                if (rowrtn.length > 0) {
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "ExRtn"
                                    }); 
                                }else{
                                    //--Verificar si existe registrado el nombre completo del cliente que llega via post
                                    mysqlConnection.query("SELECT * FROM fc_clientes WHERE fccl_nombre_completo = '"+fccl_nombre_completo+"';", (err, rownomc)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al buscar cliente específico!"
                                            })  
                                        }
                                        if (rownomc.length > 0) {
                                            return res.status(200).send({
                                                status: "Success",
                                                type: "ExCl"
                                            }); 
                                        }else{
                                            const query = `
                                                INSERT INTO fc_clientes (fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_credito_actual, fccl_fecha_crea, fccl_fecha_mod, fccl_direccion_envio, fccl_usuario_mod, fccl_saldo_positivo, fccl_puntos, fccl_mayorista, fcus_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, 0, 0, ?, ?);
                                            `;
                                            mysqlConnection.query(query, [fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_direccion_envio, fcus_id, fccl_mayorista, fcus_id], (err, rows)=>{
                                                if(err){
                                                    return res.status(500).send({
                                                        status: "Error",
                                                        message: "Error al registrar cliente!",
                                                        error: err
                                                    })  
                                                }
                                                return res.status(200).send({
                                                    status: "Success",
                                                    type: "Ok",
                                                    message: "Se registró el cliente correctamente!",
                                                    customer: rows.insertId
                                                });  
                                            });
                                        }
                                    });
                                }
                            });
                        }else{
                            //--No llega RTN via post
                            //--Verificar si existe registrado el nombre completo del cliente que llega via post
                            mysqlConnection.query("SELECT * FROM fc_clientes WHERE fccl_nombre_completo = '"+fccl_nombre_completo+"';", (err, rownomc)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al buscar cliente específico!"
                                    })  
                                }
                                if (rownomc.length > 0) {
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "ExCl"
                                    }); 
                                }else{
                                    //console.log('nortn insert: ' + fccl_limite_credito)
                                    const query = `
                                        INSERT INTO fc_clientes (fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_credito_actual, fccl_fecha_crea, fccl_fecha_mod, fccl_direccion_envio, fccl_usuario_mod, fccl_saldo_positivo, fccl_puntos, fccl_mayorista, fcus_id) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, 0, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, 0, 0, ?, ?);
                                    `;
                                    mysqlConnection.query(query, [fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_direccion_envio, fcus_id, fccl_mayorista, fcus_id], (err, rows)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al registrar cliente!",
                                                error: err
                                            })  
                                        }
                                        return res.status(200).send({
                                            status: "Success",
                                            type: "Ok",
                                            message: "Se registró el cliente correctamente!",
                                            customer: rows.insertId
                                        });  
                                    });
                                }
                            });
                        }
                    }
                });
            }else{
                //console.log('no hay identidad')
                //--No viene identidad
                //--Verificar si llega RTN Via Post
                if(fccl_rtn.length > 0){
                    //console.log('no identidad si rtn')
                    //--Verificar si existe registrada la RTN que llega via post
                    mysqlConnection.query("SELECT fccl_estado sts FROM fc_clientes WHERE fccl_rtn = '"+fccl_rtn+"';", (err, rowrtn)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al buscar cliente específico!"
                            })  
                        }
                        if (rowrtn.length > 0) {
                            return res.status(200).send({
                                status: "Success",
                                type: "ExRtn"
                            }); 
                        }else{
                            //--Verificar si existe registrado el nombre completo del cliente que llega via post
                            mysqlConnection.query("SELECT * FROM fc_clientes WHERE fccl_nombre_completo = '"+fccl_nombre_completo+"';", (err, rownomc)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al buscar cliente específico!"
                                    })  
                                }
                                if (rownomc.length > 0) {
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "ExCl"
                                    }); 
                                }else{
                                    const query = `
                                        INSERT INTO fc_clientes (fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_credito_actual, fccl_fecha_crea, fccl_fecha_mod, fccl_direccion_envio, fccl_usuario_mod, fccl_saldo_positivo, fccl_puntos, fccl_mayorista, fcus_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, 0, 0, ?, ?);
                                    `;
                                    mysqlConnection.query(query, [fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_direccion_envio, fcus_id, fccl_mayorista, fcus_id], (err, rows)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al registrar cliente!",
                                                error: err
                                            })  
                                        }
                                        return res.status(200).send({
                                            status: "Success",
                                            type: "Ok",
                                            message: "Se registró el cliente correctamente!",
                                            customer: rows.insertId
                                        });  
                                    });
                                }
                            });
                        }
                    });
                }else{
                    //--No llega RTN via post
                    //--Verificar si existe registrado el nombre completo del cliente que llega via post
                    mysqlConnection.query("SELECT * FROM fc_clientes WHERE fccl_nombre_completo = '"+fccl_nombre_completo+"';", (err, rownomc)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al buscar cliente específico!"
                            })  
                        }
                        if (rownomc.length > 0) {
                            return res.status(200).send({
                                status: "Success",
                                type: "ExCl"
                            }); 
                        }else{
                            const query = `
                                INSERT INTO fc_clientes (fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_credito_actual, fccl_fecha_crea, fccl_fecha_mod, fccl_direccion_envio, fccl_usuario_mod, fccl_saldo_positivo, fccl_puntos, fccl_mayorista, fcus_id) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, 0,DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, 0, 0, ?, ?);
                            `;
                            mysqlConnection.query(query, [fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_direccion_envio, fcus_id, fccl_mayorista, fcus_id], (err, rows)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar cliente!",
                                        error: err
                                    })  
                                }
                                return res.status(200).send({
                                    status: "Success",
                                    type: "Ok",
                                    message: "Se registró el cliente correctamente!",
                                    customer: rows.insertId
                                });  
                            });
                        }
                    });
                }
            }
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualizar identidad de un cliente en específico--//
    updateid: (req, res) => {
		//--Recoger datos del cliente
		const params = req.body;
        //-- Crear objeto de cliente
        const {fccl_id, fcus_id, identidad} = params;

        mysqlConnection.query("SELECT * FROM fc_clientes WHERE fccl_id = "+fccl_id+";", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar cliente específico!"
                })  
            }
            if (rows.length > 0) {
                //-- Si existe -- //
                const query = `
                    UPDATE fc_clientes SET fccl_identidad=?, fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccl_usuario_mod=? WHERE fccl_id=?;
                `;
                //--Actualizar información del cliente--//
                mysqlConnection.query(query, [identidad, fcus_id, fccl_id], (err, rowsu)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar cliente!",
                            error: err
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        message: "Se actualizó el cliente correctamente!"
                    });        
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "El cliente no está registrado!"
                });  
            }
        });
    },
    //--Actualización de un cliente en específico--//
    update: (req, res) => {
		//--Recoger datos del cliente
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombres = !validator.isEmpty(params.fccl_primer_nombre);  
            var validate_apellido = !validator.isEmpty(params.fccl_primer_apellido);                      
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombres, validate_apellido){
            //--Comprobar si nuevo cliente existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_clientes WHERE fccl_id = "+params.fccl_id+";", (err, infoCli)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar cliente específico!"
                    })  
                }
                if (infoCli.length > 0) {
                    //-- Si existe -- //
                    let oldSaldo=parseFloat(infoCli[0].fccl_saldo_positivo);

                    //-- Crear objeto de cliente
                    const {fccl_id, fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fccl_direccion_envio, fcus_id, fccl_saldo_positivo, fccl_mayorista} = params;
                    const query = `
                        UPDATE fc_clientes SET fccl_primer_nombre=?, fccl_segundo_nombre=?, fccl_primer_apellido=?, fccl_segundo_apellido=?, fccl_nombre_completo=?, fccl_identidad=?, fccl_rtn=?, fccl_direccion=?, fccl_telefono=?, fccl_correo=?, fccl_estado=?, fccl_credito=?, fccl_limite_credito=?, fccl_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccl_usuario_mod=?, fccl_direccion_envio=?, fccl_saldo_positivo=?, fccl_mayorista=? WHERE fccl_id=?;
                    `;
                    //--Actualizar información del cliente--//
                    mysqlConnection.query(query, [fccl_primer_nombre, fccl_segundo_nombre, fccl_primer_apellido, fccl_segundo_apellido, fccl_nombre_completo, fccl_identidad, fccl_rtn, fccl_direccion, fccl_telefono, fccl_correo, fccl_estado, fccl_credito, fccl_limite_credito, fcus_id, fccl_direccion_envio, fccl_saldo_positivo, fccl_mayorista, fccl_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar cliente!",
                                error: err
                            })  
                        }
                        /** Registrar bitacora si se cambia el saldo positivo */
                        let nwSaldo = parseFloat(fccl_saldo_positivo);
                        if(oldSaldo != nwSaldo){
                            //-Cambió el saldo positivo
                            let descrip="Se actualizó información de cliente. Saldo positivo anterior: L. "+oldSaldo.toFixed(2)+", nuevo saldo positivo: L. "+nwSaldo.toFixed(2);
                            mysqlConnection.query("INSERT INTO fc_bitacora_eventos (fcbi_titulo,fcbi_descripcion,fcbi_tabla,fcbi_fecha_crea,fcus_id) VALUES ('Actualiza Cliente','"+descrip+"','fc_clientes',DATE_SUB(NOW(), INTERVAL 6 HOUR),"+fcus_id+");", (err, cliup)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al ingresar bitacora de cambio de saldo positivo de cliente!",
                                        error: err
                                    })  
                                } 
                            });  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el cliente correctamente!"
                        }); 
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "El cliente no está registrado!"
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
    //--Información de un cliente específico--//
    show: (req, res) => { 
        let idcli = req.params.id;
        
		mysqlConnection.query("SELECT c.*, (c.fccl_limite_credito - c.fccl_credito_actual) creditods FROM fc_clientes c Where c.fccl_id="+idcli, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    customer: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información de los abonos de un cliente específico--//
    showabc: (req, res) => { 
        let idcli = req.params.id;
        let tpabono = req.params.tp;
        let tpab = '', queryab='';
        if(tpabono == 'AB'){
            queryab = "Select a.fcab_id ID, DATE(a.fcab_fecha) FECHA, a.fcab_monto VMONTO, concat('L. ', format(a.fcab_monto,2)) MONTO, a.fcab_observacion OBSERVACION, t.fctp_nombre TIPO_PAGO, u.fcus_nombre COBRADO_POR From fc_abonos a Inner Join fc_tipos t on a.fctp_id=t.fctp_id Inner Join fc_usuarios u On u.fcus_id=a.fcus_id Where a.fccl_id = "+idcli+" and a.fcab_tipo='Abono' Order By a.fcab_fecha limit 10000;";
        }else if(tpabono == 'ABP'){
            queryab = "Select a.fcab_id ID, DATE(a.fcab_fecha) FECHA, a.fcab_monto VMONTO, concat('L. ', format(a.fcab_monto,2)) MONTO, a.fcab_observacion OBSERVACION, t.fctp_nombre TIPO_PAGO, u.fcus_nombre COBRADO_POR From fc_abonos a Inner Join fc_tipos t on a.fctp_id=t.fctp_id Inner Join fc_usuarios u On u.fcus_id=a.fcus_id Where a.fccl_id = "+idcli+" and a.fcab_tipo='Abono Positivo' Order By a.fcab_fecha limit 10000;";
        }else{
            queryab = "Select a.fcab_id ID, DATE(a.fcab_fecha) FECHA, a.fcab_monto VMONTO, concat('L. ', format(a.fcab_monto,2)) MONTO, a.fcab_observacion OBSERVACION, t.fctp_nombre TIPO_PAGO, u.fcus_nombre COBRADO_POR From fc_abonos a Inner Join fc_tipos t on a.fctp_id=t.fctp_id Inner Join fc_usuarios u On u.fcus_id=a.fcus_id Where a.fccl_id = "+idcli+" Order By a.fcab_fecha limit 10000;";
        }

		mysqlConnection.query(queryab, (err, rows)=>{
            if(err){
               // console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    abono: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Obtener total en facturas pendientes de un cliente
    vtapend: (req, res) => { 
        let idcli = req.params.id;
        let query="Select sum(fcvta_total) total From fc_ventas Where fcvta_tipo='Crédito' and fccl_id="+idcli+" and fcvta_estado=2;";
        
        mysqlConnection.query(query, (err, rows)=>{
            if(err){
                //console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar total acumulado de facturas pendientes de un cliente!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información de los abonos de un cliente para reporte--//
    showpagc: (req, res) => { 
        let idcli = req.params.id;
        let tpabono = req.params.tp;
        let query = "";
        if(tpabono == 'All'){
            query = "Select DATE_FORMAT(DATE(a.fcab_fecha),'%d-%m-%Y') FECHA, c.fccl_nombre_completo CLIENTE, concat('L. ', format(a.fcab_monto,2)) MONTO, IFNULL(a.fcab_observacion,'-') OBSERVACION, t.fctp_nombre TIPO_PAGO, u.fcus_nombre COBRADO_POR From fc_abonos a Inner Join fc_clientes c on a.fccl_id=c.fccl_id inner join fc_tipos t on t.fctp_id=a.fctp_id inner join fc_usuarios u on u.fcus_id=a.fcus_id Order By a.fcab_fecha, c.fccl_nombre_completo;";
        }else{
            query = "Select DATE_FORMAT(DATE(a.fcab_fecha),'%d-%m-%Y') FECHA, c.fccl_nombre_completo CLIENTE, concat('L. ', format(a.fcab_monto,2)) MONTO, IFNULL(a.fcab_observacion,'-') OBSERVACION, t.fctp_nombre TIPO_PAGO, u.fcus_nombre COBRADO_POR From fc_abonos a Inner Join fc_clientes c on a.fccl_id=c.fccl_id inner join fc_tipos t on t.fctp_id=a.fctp_id inner join fc_usuarios u on u.fcus_id=a.fcus_id Where a.fccl_id="+idcli+" Order By a.fcab_fecha, c.fccl_nombre_completo;";
        }

		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                //console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar abono de clientes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    pagos: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información de todos los clientes habilitados--//
    showh: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_clientes Where fccl_estado='Habilitado' ORDER BY fccl_nombre_completo limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                customer: rows
            });        
        })
    },
    //--Información de todos los clientes registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT c.*, (c.fccl_limite_credito - c.fccl_credito_actual) creditods FROM fc_clientes c ORDER BY c.fccl_nombre_completo limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                customer: rows
            });        
        })
    },
    showthd: (req, res) => {
        //--Total de clientes habilitados--//
		mysqlConnection.query("Select count(*) total From fc_clientes Where fccl_estado='Habilitado';", (error, totch)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar total clientes habilitados!"
                })  
            }
            //--Total de clientes inahabilitados--//
            mysqlConnection.query("Select count(*) total From fc_clientes Where fccl_estado='Deshabilitado';", (error, totcd)=>{
                if(error){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al listar total clientes inhabilitados!"
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    customerh: totch[0].total,
                    customerd: totcd[0].total
                });
            });        
        });
    },
    //--Información de todos los clientes habilitados para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fccl_id id, fccl_nombre_completo nombre, fccl_identidad iden, fccl_credito credito, fccl_credito_actual credact, (fccl_limite_credito-fccl_credito_actual) credisp, IFNULL(fccl_saldo_positivo,0) salpos, fccl_mayorista mayorista FROM fc_clientes Where fccl_estado='Habilitado' ORDER BY fccl_nombre_completo;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                customer: rows
            });        
        })
    },
    //--Información de todos los clientes habilitados y tienen crédito para select --//
    showslc: (req, res) => {
		mysqlConnection.query("SELECT fccl_id id, fccl_nombre_completo nombre, fccl_credito credito, fccl_credito_actual credact, (fccl_limite_credito-fccl_credito_actual) credisp, IFNULL(fccl_saldo_positivo,0) salpos FROM fc_clientes Where fccl_estado='Habilitado' and fccl_credito='Si' ORDER BY fccl_nombre_completo;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                customer: rows
            });        
        })
    },
    //--Información de todos los clientes con pagos realizados--//
    showslpg: (req, res) => {
		mysqlConnection.query("Select c.fccl_id id, c.fccl_nombre_completo nombre From fc_clientes c inner join fc_abonos a on c.fccl_id=a.fccl_id Group By c.fccl_id, c.fccl_nombre_completo Order By fccl_nombre_completo;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    customer: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }
        })
    },
    //--Información de todos los clientes para select de reporte de clientes--//
    showslr: (req, res) => {
		mysqlConnection.query("SELECT fccl_id id, fccl_nombre_completo nombre FROM fc_clientes ORDER BY fccl_nombre_completo;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                customer: rows
            });        
        })
    },
    //--Información de todos los clientes para select de modulo de regalías--//
    showslrg: (req, res) => {
		mysqlConnection.query("SELECT fccl_id id, fccl_nombre_completo nombre, fccl_puntos puntos FROM fc_clientes Where fccl_identidad <> '' and fccl_puntos >= 5 ORDER BY fccl_nombre_completo;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    customer: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }      
        })
    },
    //--Información de todos los clientes al crédito para select de reporte de clientes--//
    showcre: (req, res) => {
		mysqlConnection.query("SELECT fccl_id id, fccl_nombre_completo nombre, fccl_credito_actual saldo, IFNULL(fccl_saldo_positivo,0) salpos FROM fc_clientes Where fccl_credito='Si' ORDER BY fccl_nombre_completo;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar clientes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    customer: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }   
        });
    },
    //--Cargar total de facturas al crédito pagadas por un cliente específico
    showcrepag: (req, res) => {
        let idcli = req.params.id;
		mysqlConnection.query("SELECT IFNULL(SUM(CASE WHEN fcvta_estado = 5 THEN fcvta_total ELSE 0 END),0) AS totalp, IFNULL(SUM(CASE WHEN fcvta_estado = 2 THEN fcvta_total ELSE 0 END),0) AS totals FROM fc_ventas WHERE fccl_id = "+idcli+" AND fcvta_tipo = 'Crédito';", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar facturas pendientes de pago y pagadas de un cliente!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    sale: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }   
        });
    },
    //--Listar reporte de clientes--
    showrpc: (req, res) => {
        const params = req.body;

        //-- Crear objeto de venta
        const {estado, tipo, cliente, fccl_id} = params;

        let query = ``;
        if(estado == 'All'){
            //--Todos los Clientes (habilitados/deshabilitados)
            if(tipo == 'All'){
                //--Contado/Crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }else if(tipo == 'Contado'){
                //--Clientes al contado
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_credito = 'No' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_credito = 'No' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }else{
                //--Clientes al crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_credito = 'Si' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_credito = 'Si' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }
        }else if(estado == 'Habilitado'){
            //--Clientes Habilitados
            if(tipo == 'All'){
                //--Contado/Crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Habilitado' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Habilitado' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }else if(tipo == 'Contado'){
                //--Clientes al contado
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Habilitado' And fccl_credito = 'No' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Habilitado' And fccl_credito = 'No' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }else{
                //--Clientes al crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Habilitado' And fccl_credito = 'Si' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Habilitado' And fccl_credito = 'Si' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }
        }else{
            //--Clientes deshabilitados
            if(tipo == 'All'){
                //--Contado/Crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Deshabilitado' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Deshabilitado' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }else if(tipo == 'Contado'){
                //--Clientes al contado
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Deshabilitado' And fccl_credito = 'No' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Deshabilitado' And fccl_credito = 'No' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }else{
                //--Clientes al crédito
                if(cliente == 'All'){
                    //--Todos los clientes
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Deshabilitado' And fccl_credito = 'Si' Order by fccl_nombre_completo;`;
                }else{
                    //--Cliente específico
                    query=`Select fccl_id ID, fccl_nombre_completo NOMBRE, case when fccl_identidad is null or fccl_identidad='' then '-' else fccl_identidad end IDENTIDAD, case when fccl_rtn is null or fccl_rtn='' then '-' else fccl_rtn end RTN, case when fccl_direccion is null or fccl_direccion='' then '-' else fccl_direccion end DOMICILIO, 
                    case when fccl_direccion_envio is null or fccl_direccion_envio='' then '-' else fccl_direccion_envio end DIREC_ENVIO, case when fccl_correo is null or fccl_correo='' then '-' else fccl_correo end CORREO, case when fccl_telefono is null or fccl_telefono='' then '-' else fccl_telefono end TELEFONO, fccl_estado ESTADO, fccl_credito CREDITO, 
                    fccl_limite_credito LIMITE_CREDITO, fccl_credito_actual CREDITO_ACTUAL From fc_clientes Where fccl_estado='Deshabilitado' And fccl_credito = 'Si' And fccl_id= `+fccl_id+` Order by fccl_nombre_completo;`;
                }
            }
        }

        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar reporte de clientes!"
                })  
            }

            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    customers: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    }

}

module.exports = controller;