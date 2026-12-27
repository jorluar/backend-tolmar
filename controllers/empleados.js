'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo empleado--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos
		try{
            var validate_nombre = !validator.isEmpty(params.fcem_primer_nombre);
            var validate_apellido = !validator.isEmpty(params.fcem_primer_apellido);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}); 
        }
		if(validate_nombre && validate_apellido){
			//-- Crear objeto de empleado
            const {fcem_primer_nombre, fcem_segundo_nombre, fcem_primer_apellido, fcem_segundo_apellido, fcem_identidad, fcem_direccion, fcem_telefono, fcem_correo, fcem_fecha_nacimiento, fcem_nombre_completo, fcem_estado, fcpf_id, fcsu_id, fcus_id} = params;
            
            //--Verificar si no existe registrada la identidad que llega via post
            mysqlConnection.query("SELECT fcem_estado sts FROM fc_empleados WHERE fcem_identidad = "+fcem_identidad+";", (err, rowem)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar empleado específico!"
                    });  
                }
                if (rowem.length > 0) {                    
                    return res.status(200).send({
                        status: "Success",
                        type: "ExIden"
                    }); 
                }else{
                    const query = `
                        INSERT INTO fc_empleados (fcem_primer_nombre, fcem_segundo_nombre, fcem_primer_apellido, fcem_segundo_apellido, fcem_identidad, fcem_direccion, fcem_telefono, fcem_correo, fcem_fecha_nacimiento, fcem_nombre_completo, fcem_estado, fcem_fecha_crea, fcem_fecha_mod, fcem_usuario_mod, fcpf_id, fcsu_id, fcus_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?);
                    `;
                    mysqlConnection.query(query, [fcem_primer_nombre, fcem_segundo_nombre, fcem_primer_apellido, fcem_segundo_apellido, fcem_identidad, fcem_direccion, fcem_telefono, fcem_correo, fcem_fecha_nacimiento, fcem_nombre_completo, fcem_estado, fcus_id, fcpf_id, fcsu_id, fcus_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al registrar empleado!",
                                error: err
                            }); 
                        }
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok",
                            message: "Se registró el empleado correctamente!",
                            employee: rows.insertId
                        });        
                    }); 
                }
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    update: (req, res) => {
		//--Recoger datos del empleado
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombre = !validator.isEmpty(params.fcem_primer_nombre);
            var validate_apellido = !validator.isEmpty(params.fcem_primer_apellido);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombre && validate_apellido){
            //--Comprobar si nuevo empleado existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_empleados WHERE fcem_id = "+params.fcem_id+";", (err, empleado)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar empleado específico!"
                    })  
                }
                if (empleado.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de empleado
                    const {fcem_id, fcem_primer_nombre, fcem_segundo_nombre, fcem_primer_apellido, fcem_segundo_apellido, fcem_identidad, fcem_direccion, fcem_telefono, fcem_correo, fcem_fecha_nacimiento, fcem_nombre_completo, fcem_estado, fcpf_id, fcsu_id, fcus_id} = params;
                    const query = `
                        UPDATE fc_empleados SET fcem_primer_nombre=?, fcem_segundo_nombre=?, fcem_primer_apellido=?, fcem_segundo_apellido=?, fcem_identidad=?, fcem_direccion=?, fcem_telefono=?, fcem_correo=?, fcem_fecha_nacimiento=?, fcem_nombre_completo=?, fcem_estado=?, fcem_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcem_usuario_mod=?, fcpf_id=?, fcsu_id=?, fcus_id=? WHERE fcem_id=?;
                    `;
                    //--Actualizar información del empleado--//
                    mysqlConnection.query(query, [fcem_primer_nombre, fcem_segundo_nombre, fcem_primer_apellido, fcem_segundo_apellido, fcem_identidad, fcem_direccion, fcem_telefono, fcem_correo, fcem_fecha_nacimiento, fcem_nombre_completo, fcem_estado, fcus_id, fcpf_id, fcsu_id, fcus_id, fcem_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar empleado!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la información del empleado correctamente!",
                            employees: rows
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "El empleado "+params.fcem_id+" no está registrado!"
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
    //--Información de un empleado específico--//
    showem: (req, res) => { 
        let idemp = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id WHERE e.fcem_id="+idemp, (err, rowd)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar empleado específico!"
                })  
            }
            if(rowd.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    employees: rowd
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información de empleados por estado--//
    showsts: (req, res) => { 
        let vsts = req.params.sts;

        let query = "";
        if(vsts == 'All'){
            query = "SELECT * FROM fc_empleados Order By fcem_nombre_completo;";
        }else{
            query = "SELECT * FROM fc_empleados WHERE fcem_estado='"+vsts+"' Order By fcem_nombre_completo;";
        }
        //console.log('query: ' + query)
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar empleados por estado!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    employees: rows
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
    showeh: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_empleados Where fcem_estado='Habilitado' Order By fcem_nombre_completo;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar empleados!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                employees: rows
            });        
        })
    },
    //--Información de todos los empleados registrados--//
    showg: (req, res) => {
		mysqlConnection.query("Select * From fc_empleados Order By fcem_nombre_completo;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar empleados!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                employees: rows
            });        
        })
    },
    showtehd: (req, res) => {
        //--Total de empleados habilitados--//
		mysqlConnection.query("Select count(*) total From fc_empleados Where fcem_estado='Habilitado';", (error, toteh)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar total empleados habilitados!"
                })  
            }
            //--Total de empleados inahabilitados--//
            mysqlConnection.query("Select count(*) total From fc_empleados Where fcem_estado='Deshabilitado';", (error, toted)=>{
                if(error){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al listar total empleados inhabilitados!"
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    employeeh: toteh[0].total,
                    employeed: toted[0].total
                });
            });        
        });
    },
    //--Información de todos los empleados activos para select--//
    showsl: (req, res) => {
		mysqlConnection.query("Select fcem_id id, fcem_nombre_completo nombre, fcus_id iduser From fc_empleados  Where fcem_estado='Habilitado' Order By fcem_nombre_completo;", (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar empleados!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                employees: rows
            });        
        })
    },
    //--Información de todos los empleados habiitados en un tipo de planilla específico--//
    showep: (req, res) => {
        let idtp = req.params.id;

        mysqlConnection.query("Select fcem_id id, fcem_nombre_completo nombre From fc_empleados Where fctn_id = "+idtp+" Order By fcem_nombre_completo;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar empleados!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                employees: rows
            });        
        })
    },
    //--Listar reporte de personal--
    showrpe: (req, res) => {
        const params = req.body;

        //-- Crear objeto de venta
        const {estado, perfil, planilla, fcpf_id, fctn_id} = params;

        let query = ``;
        if(estado == 'Habilitado'){
            //--Empleados habilitados
            if(perfil == 'All'){
                //--Todos los perfiles
                if(planilla == 'All'){
                    //--Todas las planillas
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Habilitado' ORDER BY e.fcem_nombre_completo;`;
                }else{
                    //--Planilla específica
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Habilitado' and e.fctn_id = `+fctn_id+` ORDER BY e.fcem_nombre_completo;`;
                }
            }else{
                //--Perfil especifico
                if(planilla == 'All'){
                    //--Todas las planillas
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Habilitado' and e.fcpf_id = `+fcpf_id+` ORDER BY e.fcem_nombre_completo;`;
                }else{
                    //--Planilla específica
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Habilitado' and e.fcpf_id = `+fcpf_id+` and e.fctn_id = `+fctn_id+` ORDER BY e.fcem_nombre_completo;`;
                }
            }
        }else if(estado == 'Deshabilitado'){
            //--Empleados deshabilitados
            if(perfil == 'All'){
                //--Todos los perfiles
                if(planilla == 'All'){
                    //--Todas las planillas
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Deshabilitado' ORDER BY e.fcem_nombre_completo;`;
                }else{
                    //--Planilla específica
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Deshabilitado' and e.fctn_id = `+fctn_id+` ORDER BY e.fcem_nombre_completo;`;
                }
            }else{
                //--Perfil especifico
                if(planilla == 'All'){
                    //--Todas las planillas
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Deshabilitado' and e.fcpf_id = `+fcpf_id+` ORDER BY e.fcem_nombre_completo;`;
                }else{
                    //--Planilla específica
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcem_estado='Deshabilitado' and e.fcpf_id = `+fcpf_id+` and e.fctn_id = `+fctn_id+` ORDER BY e.fcem_nombre_completo;`;
                }
            }
        }else{
            //--Cualquiere estado  
             if(perfil == 'All'){
                //--Todos los perfiles
                if(planilla == 'All'){
                    //--Todas las planillas
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id ORDER BY e.fcem_nombre_completo;`;
                }else{
                    //--Planilla específica
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fctn_id = `+fctn_id+` ORDER BY e.fcem_nombre_completo;`;
                }
            }else{
                //--Perfil especifico
                if(planilla == 'All'){
                    //--Todas las planillas
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcpf_id = `+fcpf_id+` ORDER BY e.fcem_nombre_completo;`;
                }else{
                    //--Planilla específica
                    query=`SELECT e.fcem_id ID, e.fcem_nombre_completo NOMBRE, e.fcem_identidad IDENTIDAD, e.fcem_correo CORREO, e.fcem_fecha_nacimiento FECHA_NAC, case when e.fcem_salario is null or e.fcem_salario = '' then 0.00 else e.fcem_salario end SALARIO, u.fcus_nombre USUARIO, p.fcpf_nombre PERFIL, e.fcem_estado ESTADO, n.fctn_nombre PLANILLA, e.fcem_telefono TELEFONO
                    FROM fc_empleados e Inner Join fc_usuarios u On e.fcus_id = u.fcus_id Inner Join fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_tipo_nomina n On n.fctn_id=e.fctn_id Where e.fcpf_id = `+fcpf_id+` and e.fctn_id = `+fctn_id+` ORDER BY e.fcem_nombre_completo;`;
                }
            }
        }
        
		mysqlConnection.query(query, (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar reporte de empleados!"
                })  
            }

            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    employees: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Listar choferes habilitados-- 
    showchofer: (req, res) => {
        mysqlConnection.query("Select fcem_id id, fcem_nombre_completo nombre From fc_empleados Where fcpf_id=17 order by fcem_nombre_completo;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar choferes habilitados!"
                });  
            }

            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    chofer: rows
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